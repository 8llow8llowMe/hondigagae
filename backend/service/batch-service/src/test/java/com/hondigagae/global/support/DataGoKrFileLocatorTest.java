package com.hondigagae.global.support;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.hondigagae.global.support.DataGoKrFileLocator.DownloadTrigger;
import com.hondigagae.global.support.DataGoKrFileLocator.InvalidResponseException;
import com.hondigagae.global.support.DataGoKrFileLocator.LocatedFile;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;

/**
 * 다운로드 버튼과 티켓 응답을 읽는 규칙. 실제 포털에 요청을 보내지 않는다.
 *
 * <p>호출 순서와 오류 코드 변환은 이 클래스를 쓰는 두 어댑터의 테스트가 본다.
 */
class DataGoKrFileLocatorTest {

    private static final String BASE_URL = "https://www.data.go.kr";
    private static final String DATASET_ID = "15043496";
    private static final String PAGE_RESOURCE = "/walkcourseimport/datagokr-olle-page-20260923.html";
    private static final String TICKET_RESOURCE = "/walkcourseimport/datagokr-olle-download-ticket-20260923.json";

    private static String resource(String name) throws IOException {
        try (InputStream in = DataGoKrFileLocatorTest.class.getResourceAsStream(name)) {
            assertThat(in).as(name).isNotNull();
            return new String(in.readAllBytes(), StandardCharsets.UTF_8);
        }
    }

    @Nested
    @DisplayName("상세 페이지의 다운로드 버튼 인자")
    class ParseDownloadTrigger {

        @Test
        @DisplayName("실제 페이지(2026-09-23)에서 publicDataPk·uddi 상세 PK·fileDetailSn 을 뽑는다")
        void extractsTriggerFromRealPage() throws IOException {
            DownloadTrigger trigger = DataGoKrFileLocator.parseDownloadTrigger(resource(PAGE_RESOURCE), DATASET_ID);

            assertThat(trigger.publicDataPk()).isEqualTo("15043496");
            assertThat(trigger.publicDataDetailPk()).isEqualTo("uddi:5e0b77df-759d-4378-a74f-bd393051521b");
            assertThat(trigger.atchFileId()).isEmpty();
            assertThat(trigger.fileDetailSn()).isEqualTo("1");
        }

        @Test
        @DisplayName("버튼이 보내는 폼 그대로 티켓 요청 본문을 만든다")
        void buildsTicketFormLikeTheButton() throws IOException {
            DownloadTrigger trigger = DataGoKrFileLocator.parseDownloadTrigger(resource(PAGE_RESOURCE), DATASET_ID);

            assertThat(trigger.toFormData().toSingleValueMap()).containsExactlyInAnyOrderEntriesOf(Map.of(
                "publicDataPk", "15043496",
                "publicDataDetailPk", "uddi:5e0b77df-759d-4378-a74f-bd393051521b",
                "atchFileId", "",
                "fileDetailSn", "1",
                "publicDataTyCode", "PR0051"));
        }

        @Test
        @DisplayName("실제 페이지의 JSON-LD 는 JSON 으로 읽히지 않는다 — 옛 전략이 매번 우회로 빠지던 원인 (#876)")
        void realPageJsonLdIsNotValidJson() throws IOException {
            String html = resource(PAGE_RESOURCE);
            int marker = html.indexOf("application/ld+json");
            String jsonLd = html.substring(html.indexOf('>', marker) + 1, html.indexOf("</script>", marker));

            assertThat(jsonLd).contains("\"DataDownload\"");
            assertThatThrownBy(() -> new ObjectMapper().readTree(jsonLd))
                .isInstanceOf(JsonProcessingException.class);
        }

        @Test
        @DisplayName("큰따옴표 인자도 읽는다")
        void acceptsDoubleQuotedArguments() {
            String html = "<a href=\"#\" data-x='fn_fileDataDown(\"15043496\", \"uddi:abc\", \"\", \"2\", \"1\")'>";

            DownloadTrigger trigger = DataGoKrFileLocator.parseDownloadTrigger(html, DATASET_ID);

            assertThat(trigger.publicDataDetailPk()).isEqualTo("uddi:abc");
            assertThat(trigger.fileDetailSn()).isEqualTo("2");
        }

        @Test
        @DisplayName("버튼이 없으면 InvalidResponseException 이고 페이지 크기를 함께 남긴다")
        void failsWhenNoTrigger() {
            String html = "<html><body>점검 중입니다</body></html>";

            assertThatThrownBy(() -> DataGoKrFileLocator.parseDownloadTrigger(html, DATASET_ID))
                .isInstanceOf(InvalidResponseException.class)
                .hasMessageContaining("fn_fileDataDown 호출 없음")
                .hasMessageContaining("calls=0 pageChars=" + html.length());
        }

        @Test
        @DisplayName("다른 데이터셋 버튼이 앞에 있어도 datasetId 가 같은 호출을 고른다 — 남의 파일을 스냅샷으로 굳히지 않는다")
        void skipsOtherDatasetTrigger() {
            String html = "fn_fileDataDown('15099999', 'uddi:other', '', '1', '1')"
                + " fn_fileDataDown('15043496', 'uddi:olle', '', '1', '1')";

            assertThat(DataGoKrFileLocator.parseDownloadTrigger(html, DATASET_ID).publicDataDetailPk())
                .isEqualTo("uddi:olle");
        }

        @Test
        @DisplayName("다른 데이터셋 버튼만 있으면 InvalidResponseException 이고 찾은 호출 수를 남긴다")
        void failsWhenOnlyOtherDataset() {
            String html = "fn_fileDataDown('15099999', 'uddi:other', '', '1', '1')";

            assertThatThrownBy(() -> DataGoKrFileLocator.parseDownloadTrigger(html, DATASET_ID))
                .isInstanceOf(InvalidResponseException.class)
                .hasMessageContaining("calls=1");
        }

        @Test
        @DisplayName("상세 PK 가 비어 있으면 InvalidResponseException")
        void failsWhenDetailPkBlank() {
            String html = "fn_fileDataDown('15043496', '', '', '1', '1')";

            assertThatThrownBy(() -> DataGoKrFileLocator.parseDownloadTrigger(html, DATASET_ID))
                .isInstanceOf(InvalidResponseException.class);
        }
    }

    @Nested
    @DisplayName("다운로드 티켓 응답")
    class ParseDownloadTicket {

        @Test
        @DisplayName("실제 응답(2026-09-23)에서 atchFileId·fileDetailSn 을 읽어 fileDownload.do 주소를 만든다")
        void buildsDownloadUrlFromRealTicket() throws IOException {
            LocatedFile source =
                DataGoKrFileLocator.parseDownloadTicket(resource(TICKET_RESOURCE), BASE_URL, DATASET_ID);

            assertThat(source.fileId()).isEqualTo("FILE_000000007665534");
            assertThat(source.fileDetailSn()).isEqualTo("1");
            assertThat(source.contentUrl())
                .isEqualTo("https://www.data.go.kr/cmm/cmm/fileDownload.do?atchFileId=FILE_000000007665534&fileDetailSn=1");
        }

        @Test
        @DisplayName("fileDetailSn 이 숫자로 와도 읽는다")
        void acceptsNumericFileDetailSn() {
            String json = "{\"status\":true,\"atchFileId\":\"FILE_1\",\"fileDetailSn\":2}";

            assertThat(DataGoKrFileLocator.parseDownloadTicket(json, BASE_URL, DATASET_ID).fileDetailSn()).isEqualTo("2");
        }

        @Test
        @DisplayName("status=false 면 포털이 준 error 문구와 함께 InvalidResponseException")
        void failsWhenStatusFalse() {
            String json = "{\"status\":false,\"error\":\"파일이 존재하지 않습니다.\"}";

            assertThatThrownBy(() -> DataGoKrFileLocator.parseDownloadTicket(json, BASE_URL, DATASET_ID))
                .isInstanceOf(InvalidResponseException.class)
                .hasMessageContaining("status=false")
                .hasMessageContaining("파일이 존재하지 않습니다.");
        }

        @Test
        @DisplayName("티켓의 publicDataPk 가 datasetId 와 다르면 InvalidResponseException — 남의 파일을 받지 않는다")
        void failsWhenTicketDatasetDiffers() {
            String json = "{\"status\":true,\"atchFileId\":\"FILE_9\",\"fileDetailSn\":\"1\","
                + "\"dataSetFileDetailInfo\":{\"publicDataPk\":\"15099999\"}}";

            assertThatThrownBy(() -> DataGoKrFileLocator.parseDownloadTicket(json, BASE_URL, DATASET_ID))
                .isInstanceOf(InvalidResponseException.class)
                .hasMessageContaining("publicDataPk=15099999");
        }

        @Test
        @DisplayName("JSON 이 아니면(점검 HTML) InvalidResponseException")
        void failsWhenNotJson() {
            assertThatThrownBy(() -> DataGoKrFileLocator.parseDownloadTicket("<html>점검</html>", BASE_URL, DATASET_ID))
                .isInstanceOf(InvalidResponseException.class);
        }

        @Test
        @DisplayName("status=true 인데 atchFileId 가 비어 있으면 InvalidResponseException")
        void failsWhenFileIdMissing() {
            String json = "{\"status\":true,\"atchFileId\":\"\",\"fileDetailSn\":\"1\"}";

            assertThatThrownBy(() -> DataGoKrFileLocator.parseDownloadTicket(json, BASE_URL, DATASET_ID))
                .isInstanceOf(InvalidResponseException.class);
        }
    }
}
