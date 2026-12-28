package com.hondigagae.domainlayer.placeimport.adapter.out.client;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.hondigagae.domainlayer.placeimport.application.exception.PlaceImportErrorCode;
import com.hondigagae.domainlayer.placeimport.application.exception.PlaceImportException;
import com.hondigagae.domainlayer.placeimport.application.port.out.query.CultureFacilitySourceQueryResult;
import com.hondigagae.global.properties.CultureFacilityProperties;
import io.github.resilience4j.circuitbreaker.CircuitBreakerRegistry;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.web.reactive.function.client.ClientResponse;
import org.springframework.web.reactive.function.client.WebClient;
import reactor.core.publisher.Mono;

/**
 * 포털에서 파일 주소를 찾는 흐름과 내려받은 파일의 최소 검증.
 *
 * <p><b>실제 포털에 요청을 보내지 않는다.</b> 여기서 고정하는 것은 HTTP 가 아니라 "우리가 받은
 * 바이트를 어떻게 읽는가"다 — 파싱과 검증을 static/package-private 으로 떼어 둔 이유가 이것이다.
 * 픽스처는 2026-09 실측 응답 형태를 옮긴 것이다.
 */
class DataGoKrCultureFacilitySourceAdapterTest {

    private static final String BASE_URL = "https://www.data.go.kr";
    private static final String DATASET_ID = "15111389";
    private static final String PAGE_URI = BASE_URL + "/data/15111389/fileData.do";

    /** 2026-12-28 실측. JSON-LD 는 정상 JSON 이지만 {@code distribution} 이 없다 — 옛 파서가 실패한 페이지다. */
    private static final String PAGE = """
        <!DOCTYPE html><html><head>
        <script type="application/ld+json">
        {"@context":"https://schema.org","@type":"Dataset","name":"한국문화정보원_전국 반려동물 동반 가능 문화시설 위치 데이터","encodingFormat":"CSV"}
        </script></head><body>
        <a href="#" onclick="fileDetailObj.fn_fileDataDown('15111389', 'uddi:41944402-8249-4e45-9e9d-a52d0a7db1cc', '','1', '6')">다운로드</a>
        </body></html>
        """;
    private static final String TICKET = """
        {"atchFileId":"FILE_000000003214426","fileDetailSn":"1","status":true,"dataSetFileDetailInfo":{"publicDataPk":"15111389"}}
        """;

    private static PlaceImportErrorCode errorCodeOf(Throwable exception) {
        return ((PlaceImportException) exception).getErrorCode();
    }

    @Nested
    @DisplayName("resolveLatest — 페이지의 다운로드 버튼 → 티켓 (#1581)")
    class ResolveLatest {

        private final CircuitBreakerRegistry registry = CircuitBreakerRegistry.ofDefaults();
        private final List<String> calls = new ArrayList<>();

        private DataGoKrCultureFacilitySourceAdapter adapter(String page, HttpStatus ticketStatus, String ticket) {
            WebClient webClient = WebClient.builder()
                .exchangeFunction(request -> {
                    calls.add(request.method() + " " + request.url() + " referer=" + request.headers().getFirst(HttpHeaders.REFERER));
                    boolean isPage = request.method() == HttpMethod.GET;
                    return Mono.just(ClientResponse.create(isPage ? HttpStatus.OK : ticketStatus)
                        .header(HttpHeaders.CONTENT_TYPE, "text/html;charset=UTF-8")
                        .body(isPage ? page : ticket)
                        .build());
                })
                .build();
            return new DataGoKrCultureFacilitySourceAdapter(webClient,
                new CultureFacilityProperties(null, true, BASE_URL, DATASET_ID, null, 5_000, 1L), registry);
        }

        @Test
        @DisplayName("JSON-LD 에 배포 정보가 없어도 버튼과 티켓으로 파일을 찾고, 파일 ID 는 옛 경로와 같다")
        void resolvesWithoutJsonLdDistribution() {
            CultureFacilitySourceQueryResult source = adapter(PAGE, HttpStatus.OK, TICKET).resolveLatest();

            // 직전 스냅샷에 남은 값이다. 달라지면 배포 뒤 같은 파일을 새 파일로 오판한다.
            assertThat(source.fileId()).isEqualTo("FILE_000000003214426");
            assertThat(source.fileDetailSn()).isEqualTo("1");
            assertThat(source.contentUrl())
                .isEqualTo(BASE_URL + "/cmm/cmm/fileDownload.do?atchFileId=FILE_000000003214426&fileDetailSn=1");
            assertThat(calls).containsExactly(
                "GET " + PAGE_URI + " referer=null",
                "POST " + BASE_URL + "/tcs/dss/selectFileDataDownload.do referer=" + PAGE_URI);
        }

        @Test
        @DisplayName("버튼이 없으면 CULTURE_SOURCE_PAGE_INVALID — 조용히 넘어가지 않는다")
        void failsWhenButtonMissing() {
            assertThatThrownBy(() -> adapter("<html><body>점검 중입니다</body></html>", HttpStatus.OK, TICKET).resolveLatest())
                .isInstanceOf(PlaceImportException.class)
                .hasMessageContaining("fn_fileDataDown 호출 없음")
                .extracting(DataGoKrCultureFacilitySourceAdapterTest::errorCodeOf)
                .isEqualTo(PlaceImportErrorCode.CULTURE_SOURCE_PAGE_INVALID);
        }

        @Test
        @DisplayName("티켓 요청이 5xx 면 CULTURE_SOURCE_PAGE_FAILED 이고 실패한 주소를 남긴다")
        void failsWhenTicketServerError() {
            assertThatThrownBy(() -> adapter(PAGE, HttpStatus.INTERNAL_SERVER_ERROR, "오류").resolveLatest())
                .isInstanceOf(PlaceImportException.class)
                .hasMessageContaining("selectFileDataDownload.do")
                .extracting(DataGoKrCultureFacilitySourceAdapterTest::errorCodeOf)
                .isEqualTo(PlaceImportErrorCode.CULTURE_SOURCE_PAGE_FAILED);
        }

        @Test
        @DisplayName("서킷이 열려 있으면 포털을 부르지 않고 CULTURE_SOURCE_CIRCUIT_OPEN")
        void failsFastWhenCircuitOpen() {
            registry.circuitBreaker(DataGoKrCultureFacilitySourceAdapter.CIRCUIT_NAME).transitionToOpenState();

            assertThatThrownBy(() -> adapter(PAGE, HttpStatus.OK, TICKET).resolveLatest())
                .isInstanceOf(PlaceImportException.class)
                .extracting(DataGoKrCultureFacilitySourceAdapterTest::errorCodeOf)
                .isEqualTo(PlaceImportErrorCode.CULTURE_SOURCE_CIRCUIT_OPEN);
            assertThat(calls).isEmpty();
        }
    }

    @Nested
    @DisplayName("내려받은 파일 최소 검증")
    class Validate {

        @TempDir
        Path tempDir;

        private DataGoKrCultureFacilitySourceAdapter adapter(long minContentLength) {
            // WebClient·서킷은 이 경로에서 쓰이지 않는다 — 검증은 파일과 설정값만 본다.
            return new DataGoKrCultureFacilitySourceAdapter(null,
                new CultureFacilityProperties(null, true, null, null, tempDir.toString(), 0, minContentLength), null);
        }

        private Path write(String content) throws IOException {
            Path file = tempDir.resolve("downloaded.csv");
            Files.writeString(file, content, StandardCharsets.UTF_8);
            return file;
        }

        @Test
        @DisplayName("헤더에 시설명이 있고 크기가 충분하면 통과한다")
        void acceptsRealCsv() throws IOException {
            Path file = write("﻿시설명,카테고리3,시도 명칭\n달빛카페,카페,제주특별자치도\n");

            adapter(1).validate(file, Files.size(file), Files.size(file));
        }

        @Test
        @DisplayName("Content-Length 헤더가 없으면(청크 전송) 대조를 건너뛰고 나머지만 본다")
        void skipsComparisonWhenHeaderAbsent() throws IOException {
            Path file = write("﻿시설명,카테고리3,시도 명칭\n달빛카페,카페,제주특별자치도\n");

            adapter(1).validate(file, Files.size(file), null);
        }

        @Test
        @DisplayName("헤더 크기와 실제 크기가 다르면 CULTURE_DOWNLOAD_INVALID — 잘린 판본이 스냅샷으로 굳지 않게")
        void rejectsTruncatedTransfer() throws IOException {
            // 전송이 중간에 끊긴 상황. 잘린 본문도 1MB 하한과 첫 줄 '시설명' 은 그대로 통과하므로,
            // 여기서 걸러 내지 않으면 다음 실행부터 같은 atchFileId 로 영구 SKIP 된다.
            Path file = write("﻿시설명,카테고리3,시도 명칭\n달빛카페,카페,제주특별자치도\n");

            assertThatThrownBy(() -> adapter(1).validate(file, Files.size(file), 30_633_222L))
                .isInstanceOf(PlaceImportException.class)
                .hasMessageContaining("Content-Length")
                .extracting(exception -> ((PlaceImportException) exception).getErrorCode())
                .isEqualTo(PlaceImportErrorCode.CULTURE_DOWNLOAD_INVALID);
        }

        @Test
        @DisplayName("최소 크기에 못 미치면 CULTURE_DOWNLOAD_INVALID")
        void rejectsTooSmallFile() throws IOException {
            Path file = write("﻿시설명,카테고리3\n");

            assertThatThrownBy(() -> adapter(1_048_576L).validate(file, Files.size(file), Files.size(file)))
                .isInstanceOf(PlaceImportException.class)
                .extracting(exception -> ((PlaceImportException) exception).getErrorCode())
                .isEqualTo(PlaceImportErrorCode.CULTURE_DOWNLOAD_INVALID);
        }

        @Test
        @DisplayName("점검 안내 HTML 을 200 으로 받아도 첫 줄에서 걸러낸다")
        void rejectsHtmlErrorPage() throws IOException {
            Path file = write("<!DOCTYPE html><html><head><title>서비스 점검 안내</title></head>\n");

            assertThatThrownBy(() -> adapter(1).validate(file, Files.size(file), Files.size(file)))
                .isInstanceOf(PlaceImportException.class)
                .extracting(exception -> ((PlaceImportException) exception).getErrorCode())
                .isEqualTo(PlaceImportErrorCode.CULTURE_DOWNLOAD_INVALID);
        }
    }
}
