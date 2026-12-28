package com.hondigagae.global.support;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.resilience4j.circuitbreaker.CallNotPermittedException;
import io.github.resilience4j.circuitbreaker.CircuitBreaker;
import java.time.Duration;
import java.util.function.Supplier;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.springframework.http.HttpHeaders;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.reactive.function.BodyInserters;
import org.springframework.web.reactive.function.client.WebClient;
import org.springframework.web.util.UriComponentsBuilder;

/**
 * 공공데이터포털 파일데이터의 지금 올라와 있는 파일 주소를 찾는다 (#876, #1581).
 *
 * <p>상세 페이지({@code /data/{datasetId}/fileData.do})의 "다운로드" 버튼이 브라우저에서 하는 일을
 * 그대로 따라 한다 ({@code data-api-analysis.md} §10).
 * <ol>
 *   <li>페이지 HTML 에서 {@code fn_fileDataDown(publicDataPk, publicDataDetailPk, atchFileId,
 *       fileDetailSn, publicDataHistSn)} 인자를 읽는다. {@code publicDataDetailPk} 는 {@code uddi:} 로
 *       시작하는 상세 PK 이고, 페이지에 박힌 {@code atchFileId} 인자는 빈 값이다.</li>
 *   <li>그 인자로 {@code POST /tcs/dss/selectFileDataDownload.do} 를 불러 지금 올라와 있는 파일의
 *       {@code atchFileId}·{@code fileDetailSn} 을 받는다.</li>
 *   <li>받을 주소 {@code /cmm/cmm/fileDownload.do?atchFileId=…&fileDetailSn=…} 를 만든다. 받는 것은
 *       호출자가 한다 - 파일 크기와 검증 기준이 원천마다 다르다.</li>
 * </ol>
 *
 * <p><b>페이지의 JSON-LD 는 읽지 않는다.</b> 올레는 {@code description} 의 이스케이프 안 된 따옴표로
 * 블록이 JSON 으로 읽히지 않았고(#876), 문화정보원은 포털이 {@code distribution} 을 통째로 빼
 * 운영 적재가 8주 동안 실패했다(#1581).
 *
 * <p>문화정보원({@code placeimport})과 올레({@code walkcourseimport}) 어댑터가 같이 쓴다. 컨텍스트 밖에 두는
 * 이유는 {@link ContentDispositionFileName} 과 같다. 오류 코드는 컨텍스트마다 달라 여기서는 중립 예외만
 * 던지고 어댑터가 자기 코드로 바꾼다.
 */
public final class DataGoKrFileLocator {

    static final String DOWNLOAD_TICKET_PATH = "/tcs/dss/selectFileDataDownload.do";
    static final String FILE_DOWNLOAD_PATH = "/cmm/cmm/fileDownload.do";

    private static final ObjectMapper OBJECT_MAPPER = new ObjectMapper();

    private static final String QUOTED_ARG = "\\s*['\"]([^'\"]*)['\"]\\s*";
    /** 다운로드 버튼의 onclick. 인자는 따옴표로 감싼 문자열 다섯 개이고 앞의 넷만 쓴다. */
    private static final Pattern DOWNLOAD_TRIGGER_PATTERN = Pattern.compile(
        "fn_fileDataDown\\(" + QUOTED_ARG + "," + QUOTED_ARG + "," + QUOTED_ARG + "," + QUOTED_ARG + ",");

    /** 버튼이 보내는 값 그대로. 파일데이터 유형 코드다. */
    private static final String FILE_DATA_TYPE_CODE = "PR0051";

    private DataGoKrFileLocator() {
    }

    /** 데이터셋 상세 페이지 주소. 내려받을 때 Referer 로도 쓴다. */
    public static String detailPageUri(String baseUrl, String datasetId) {
        return "%s/data/%s/fileData.do".formatted(baseUrl, datasetId);
    }

    /**
     * 페이지 → 다운로드 티켓 순서로 불러 파일 주소를 찾는다.
     *
     * <p>서킷은 전송 호출만 감싼다. 응답을 읽지 못한 것은 원천 장애가 아니라 우리 파서의 문제라
     * 서킷을 열 일이 아니다.
     *
     * @throws CallNotPermittedException 서킷이 열려 있다
     * @throws FetchFailedException      페이지나 티켓을 받지 못했다
     * @throws InvalidResponseException  받았지만 파일을 찾지 못했다 (페이지 개편·점검 안내)
     */
    public static LocatedFile locate(WebClient webClient, CircuitBreaker circuitBreaker,
        String baseUrl, String datasetId, String userAgent, Duration timeout) {
        String pageUri = detailPageUri(baseUrl, datasetId);
        String html = fetchText(circuitBreaker, pageUri, () -> webClient.get()
            .uri(pageUri)
            .header(HttpHeaders.USER_AGENT, userAgent)
            .retrieve()
            .bodyToMono(String.class)
            .block(timeout));

        DownloadTrigger trigger = parseDownloadTrigger(html, datasetId);

        String ticketUri = baseUrl + DOWNLOAD_TICKET_PATH;
        String ticket = fetchText(circuitBreaker, ticketUri, () -> webClient.post()
            .uri(ticketUri)
            .header(HttpHeaders.REFERER, pageUri)
            .header(HttpHeaders.USER_AGENT, userAgent)
            .body(BodyInserters.fromFormData(trigger.toFormData()))
            .retrieve()
            .bodyToMono(String.class)
            .block(timeout));

        return parseDownloadTicket(ticket, baseUrl, datasetId);
    }

    private static String fetchText(CircuitBreaker circuitBreaker, String uri, Supplier<String> call) {
        try {
            return circuitBreaker.executeSupplier(call);
        } catch (CallNotPermittedException exception) {
            throw exception;
        } catch (RuntimeException exception) {
            throw new FetchFailedException(uri, exception);
        }
    }

    /**
     * 페이지에서 이 데이터셋의 다운로드 버튼 인자를 읽는다.
     *
     * <p>첫 인자(publicDataPk)가 {@code datasetId} 와 같은 호출만 본다. 2026-09-23 페이지에는 호출이
     * 하나뿐이지만, 관련 데이터셋이나 이력 버튼이 앞에 붙으면 남의 파일을 받아 스냅샷으로 굳힐 수 있다.
     * 같은 데이터셋 호출이 여럿이면 첫 번째를 쓴다.
     */
    static DownloadTrigger parseDownloadTrigger(String html, String datasetId) {
        if (html == null || html.isBlank()) {
            throw new InvalidResponseException("빈 페이지");
        }
        Matcher matcher = DOWNLOAD_TRIGGER_PATTERN.matcher(html);
        int calls = 0;
        while (matcher.find()) {
            calls++;
            if (!matcher.group(1).trim().equals(datasetId)) {
                continue;
            }
            DownloadTrigger trigger = new DownloadTrigger(
                matcher.group(1).trim(), matcher.group(2).trim(), matcher.group(3).trim(), matcher.group(4).trim());
            if (trigger.publicDataDetailPk().isEmpty()) {
                throw new InvalidResponseException("fn_fileDataDown 상세 PK 비어 있음 publicDataPk='%s'".formatted(trigger.publicDataPk()));
            }
            return trigger;
        }
        throw new InvalidResponseException("datasetId=%s 의 fn_fileDataDown 호출 없음 (calls=%d pageChars=%d)"
                .formatted(datasetId, calls, html.length()));
    }

    /**
     * {@code selectFileDataDownload.do} 응답에서 지금 올라와 있는 파일을 읽는다.
     *
     * <p>응답은 {@code Content-Type: text/html} 이지만 본문은 JSON 이다. 쓰는 것은 최상위
     * {@code status}·{@code atchFileId}·{@code fileDetailSn} 셋이고, 실패면 {@code status=false}
     * 와 {@code error} 문구가 온다.
     *
     * <p>{@code dataSetFileDetailInfo.publicDataPk} 가 있으면 {@code datasetId} 와 대조한다 — 페이지에서
     * 버튼을 고를 때와 같은 방어다. 남의 파일이 스냅샷으로 굳으면 다음 실행부터 조용히 SKIP 된다.
     */
    static LocatedFile parseDownloadTicket(String json, String baseUrl, String datasetId) {
        if (json == null || json.isBlank()) {
            throw new InvalidResponseException("다운로드 티켓 빈 응답");
        }
        JsonNode tree;
        try {
            tree = OBJECT_MAPPER.readTree(json.trim());
        } catch (JsonProcessingException exception) {
            throw new InvalidResponseException("다운로드 티켓이 JSON 이 아님 (%s)".formatted(exception.getOriginalMessage()));
        }
        if (!tree.path("status").asBoolean(false)) {
            throw new InvalidResponseException("다운로드 티켓 status=false error=%s".formatted(text(tree, "error")));
        }
        String ticketDatasetId = text(tree.path("dataSetFileDetailInfo"), "publicDataPk");
        if (ticketDatasetId != null && !ticketDatasetId.isBlank() && !ticketDatasetId.trim().equals(datasetId)) {
            throw new InvalidResponseException("다운로드 티켓 publicDataPk=%s 가 datasetId=%s 와 다름".formatted(ticketDatasetId, datasetId));
        }

        String fileId = text(tree, "atchFileId");
        String fileDetailSn = text(tree, "fileDetailSn");
        if (fileId == null || fileId.isBlank() || fileDetailSn == null || fileDetailSn.isBlank()) {
            throw new InvalidResponseException("다운로드 티켓에 atchFileId·fileDetailSn 없음");
        }
        // 인코딩하지 않은 문자열로 만든다. UriComponentsBuilder.toUriString() 은 encode 까지 하므로
        // build().toUriString() 을 쓴다 - 문자열 URI 는 openApiWebClient 의 DefaultUriBuilderFactory 가
        // 보낼 때 한 번 인코딩한다. 여기서도 하면 두 번이 된다.
        String contentUrl = UriComponentsBuilder.fromUriString(baseUrl + FILE_DOWNLOAD_PATH)
            .queryParam("atchFileId", fileId)
            .queryParam("fileDetailSn", fileDetailSn)
            .build()
            .toUriString();
        return new LocatedFile(fileId, fileDetailSn, contentUrl);
    }

    private static String text(JsonNode node, String field) {
        JsonNode value = node.get(field);
        return value == null || !value.isValueNode() || value.isNull() ? null : value.asText();
    }

    /**
     * 다운로드 버튼 {@code fn_fileDataDown} 의 앞 네 인자.
     *
     * @param publicDataPk       데이터셋 번호 ({@code 15043496})
     * @param publicDataDetailPk {@code uddi:} 로 시작하는 상세 PK
     * @param atchFileId         페이지에서는 빈 값이다. 버튼이 보내는 그대로 넘긴다
     * @param fileDetailSn       파일 순번
     */
    record DownloadTrigger(String publicDataPk, String publicDataDetailPk, String atchFileId, String fileDetailSn) {

        MultiValueMap<String, String> toFormData() {
            MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
            form.add("publicDataPk", publicDataPk);
            form.add("publicDataDetailPk", publicDataDetailPk);
            form.add("atchFileId", atchFileId);
            form.add("fileDetailSn", fileDetailSn);
            form.add("publicDataTyCode", FILE_DATA_TYPE_CODE);
            return form;
        }
    }

    /**
     * 지금 올라와 있는 파일.
     *
     * @param fileId       {@code atchFileId}. 파일이 바뀌면 바뀌는 값이라 갱신 판정에 쓴다
     * @param fileDetailSn 파일 순번
     * @param contentUrl   내려받을 주소
     */
    public record LocatedFile(String fileId, String fileDetailSn, String contentUrl) {
    }

    /** 페이지나 티켓을 받지 못했다. 메시지는 부르던 주소다. */
    public static final class FetchFailedException extends RuntimeException {

        FetchFailedException(String uri, Throwable cause) {
            super(uri, cause);
        }
    }

    /** 응답은 받았지만 파일을 찾지 못했다. */
    public static final class InvalidResponseException extends RuntimeException {

        InvalidResponseException(String message) {
            super(message);
        }
    }
}
