package com.hondigagae.domainlayer.walkcourseimport.adapter.out.client;

import com.hondigagae.domainlayer.walkcourseimport.application.exception.WalkCourseImportErrorCode;
import com.hondigagae.domainlayer.walkcourseimport.application.exception.WalkCourseImportException;
import com.hondigagae.domainlayer.walkcourseimport.application.port.out.OlleCourseSourcePort;
import com.hondigagae.domainlayer.walkcourseimport.application.port.out.query.OlleCourseCsvFileQueryResult;
import com.hondigagae.domainlayer.walkcourseimport.application.port.out.query.OlleCourseSourceQueryResult;
import com.hondigagae.global.properties.OlleCourseProperties;
import com.hondigagae.global.support.ContentDispositionFileName;
import com.hondigagae.global.support.DataGoKrFileLocator;
import com.hondigagae.global.support.DataGoKrFileLocator.FetchFailedException;
import com.hondigagae.global.support.DataGoKrFileLocator.InvalidResponseException;
import com.hondigagae.global.support.DataGoKrFileLocator.LocatedFile;
import io.github.resilience4j.circuitbreaker.CallNotPermittedException;
import io.github.resilience4j.circuitbreaker.CircuitBreakerRegistry;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.charset.Charset;
import java.nio.charset.CharsetDecoder;
import java.nio.charset.CodingErrorAction;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.time.Duration;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.io.buffer.DataBuffer;
import org.springframework.core.io.buffer.DataBufferUtils;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Component;
import org.springframework.web.reactive.function.client.WebClient;
import reactor.core.publisher.Flux;

/**
 * 공공데이터포털 제주올레 CSV 원천 어댑터.
 *
 * <p>파일 주소는 {@link DataGoKrFileLocator} 가 상세 페이지의 다운로드 버튼을 따라 찾는다.
 * 공개된 오픈 API 가 아니라 페이지가 바뀌면 끊기므로 실패는 {@code SOURCE_PAGE_*} 로 분명히 드러내고,
 * 그때는 로컬 우회 파일로 물러난다.
 *
 * <p>올레 CSV 는 수십 행이라 메모리에 올려도 되지만, 문화정보원과 같은 스트리밍 경로를
 * 쓴다 - 포털이 점검 HTML 을 주면 그것도 파일로 받은 뒤 첫 줄에서 거른다.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class DataGoKrOlleCourseSourceAdapter implements OlleCourseSourcePort {

    public static final String CIRCUIT_NAME = "datagokr";

    /** 첫 줄에 이 컬럼이 없으면 CSV 가 아니라 오류 페이지를 받은 것이다. */
    static final String CSV_HEADER_MARKER = "코스별";
    private static final String BOM = "\uFEFF";
    private static final String USER_AGENT = "hondigagae-batch/1.0 (+https://github.com/8llow8llowMe/hondigagae)";
    private static final int HEADER_PROBE_BYTES = 4096;

    private final WebClient openApiWebClient;
    private final OlleCourseProperties properties;
    private final CircuitBreakerRegistry circuitBreakerRegistry;

    @Override
    public OlleCourseSourceQueryResult resolveLatest() {
        LocatedFile file;
        try {
            file = DataGoKrFileLocator.locate(openApiWebClient, circuitBreakerRegistry.circuitBreaker(CIRCUIT_NAME),
                properties.baseUrl(), properties.datasetId(), USER_AGENT, Duration.ofMillis(properties.readTimeoutMs()));
        } catch (CallNotPermittedException exception) {
            throw new WalkCourseImportException(WalkCourseImportErrorCode.SOURCE_CIRCUIT_OPEN, exception);
        } catch (FetchFailedException exception) {
            throw new WalkCourseImportException(WalkCourseImportErrorCode.SOURCE_PAGE_FAILED, exception.getCause(), exception.getMessage());
        } catch (InvalidResponseException exception) {
            throw new WalkCourseImportException(WalkCourseImportErrorCode.SOURCE_PAGE_INVALID, exception.getMessage());
        }
        log.info("olle course source resolved fileId={} fileDetailSn={}", file.fileId(), file.fileDetailSn());
        return new OlleCourseSourceQueryResult(file.fileId(), file.fileDetailSn(), file.contentUrl());
    }

    @Override
    public OlleCourseCsvFileQueryResult download(OlleCourseSourceQueryResult source) {
        Path tempFile = createTempFile();
        try {
            HttpHeaders responseHeaders = transfer(source, tempFile);
            long contentLength = Files.size(tempFile);
            validate(tempFile, contentLength, declaredContentLength(responseHeaders));

            String fileName = ContentDispositionFileName.parse(responseHeaders.getFirst(HttpHeaders.CONTENT_DISPOSITION));
            log.info("olle course csv downloaded fileId={} fileName={} bytes={} path={}",
                source.fileId(), fileName, contentLength, tempFile);
            return new OlleCourseCsvFileQueryResult(tempFile, fileName, contentLength);
        } catch (CallNotPermittedException exception) {
            deleteQuietly(tempFile);
            throw new WalkCourseImportException(WalkCourseImportErrorCode.SOURCE_CIRCUIT_OPEN, exception);
        } catch (WalkCourseImportException exception) {
            deleteQuietly(tempFile);
            throw exception;
        } catch (IOException | RuntimeException exception) {
            deleteQuietly(tempFile);
            throw new WalkCourseImportException(WalkCourseImportErrorCode.DOWNLOAD_FAILED, exception, source.contentUrl());
        }
    }

    private HttpHeaders transfer(OlleCourseSourceQueryResult source, Path tempFile) {
        return circuitBreakerRegistry.circuitBreaker(CIRCUIT_NAME).executeSupplier(() -> {
            ResponseEntity<Flux<DataBuffer>> response = openApiWebClient.get()
                .uri(source.contentUrl())
                .header(HttpHeaders.REFERER, DataGoKrFileLocator.detailPageUri(properties.baseUrl(), properties.datasetId()))
                .header(HttpHeaders.USER_AGENT, USER_AGENT)
                .retrieve()
                .toEntityFlux(DataBuffer.class)
                .block(Duration.ofMillis(properties.readTimeoutMs()));

            Flux<DataBuffer> body = response == null ? null : response.getBody();
            if (body == null) {
                throw new WalkCourseImportException(WalkCourseImportErrorCode.DOWNLOAD_FAILED, "빈 응답");
            }
            DataBufferUtils.write(body, tempFile, StandardOpenOption.CREATE, StandardOpenOption.TRUNCATE_EXISTING)
                .block(Duration.ofMillis(properties.readTimeoutMs()));
            return response.getHeaders();
        });
    }

    private static Long declaredContentLength(HttpHeaders headers) {
        long declared = headers.getContentLength();
        return declared < 0 ? null : declared;
    }

    /**
     * 받은 것이 정말 올레 CSV 인지 최소한만 확인한다.
     *
     * <p>포털이 점검 중이면 200 으로 HTML 안내 페이지를 준다. 첫 줄 {@code 코스별} 이 없으면
     * 거부한다. 원본이 CP949 일 수 있어 UTF-8 과 MS949 둘 다 본다.
     *
     * <p>헤더 {@code Content-Length} 가 있으면 디스크 바이트 수와 같아야 한다. 잘린 판본이
     * 스냅샷으로 굳으면 다음 실행부터 같은 {@code atchFileId} 로 영구 SKIP 된다.
     */
    void validate(Path tempFile, long contentLength, Long declaredContentLength) throws IOException {
        if (declaredContentLength != null && declaredContentLength != contentLength) {
            throw new WalkCourseImportException(WalkCourseImportErrorCode.DOWNLOAD_INVALID,
                "Content-Length 불일치 expected=%d actual=%d".formatted(declaredContentLength, contentLength));
        }
        if (contentLength < properties.minContentLength()) {
            throw new WalkCourseImportException(WalkCourseImportErrorCode.DOWNLOAD_INVALID,
                "%d bytes < %d".formatted(contentLength, properties.minContentLength()));
        }
        if (!headerLooksLikeCsv(tempFile)) {
            throw new WalkCourseImportException(WalkCourseImportErrorCode.DOWNLOAD_INVALID,
                "첫 줄에 '%s' 없음".formatted(CSV_HEADER_MARKER));
        }
    }

    /**
     * 첫 줄만 떼어 두 인코딩으로 본다.
     *
     * <p>엄격 디코딩(REPORT)이라 멀티바이트 글자 중간에서 자르면 정상 CSV 도 거부된다. 그래서 고정
     * 길이가 아니라 첫 {@code \n} 바이트에서 자른다 — {@code 0x0A} 는 UTF-8 에서도 MS949 에서도
     * 멀티바이트 글자 안에 나오지 않는다. 첫 줄이 {@value #HEADER_PROBE_BYTES} 바이트를 넘으면
     * 헤더가 아니라고 본다.
     */
    static boolean headerLooksLikeCsv(Path tempFile) throws IOException {
        byte[] probe = firstLineBytes(tempFile);
        return firstLineContains(probe, StandardCharsets.UTF_8) || firstLineContains(probe, Charset.forName("MS949"));
    }

    private static byte[] firstLineBytes(Path tempFile) throws IOException {
        byte[] head;
        try (java.io.InputStream in = Files.newInputStream(tempFile)) {
            head = in.readNBytes(HEADER_PROBE_BYTES);
        }
        for (int i = 0; i < head.length; i++) {
            if (head[i] == '\n') {
                return java.util.Arrays.copyOf(head, i);
            }
        }
        return head;
    }

    private static boolean firstLineContains(byte[] bytes, Charset charset) {
        try {
            CharsetDecoder decoder = charset.newDecoder()
                .onMalformedInput(CodingErrorAction.REPORT)
                .onUnmappableCharacter(CodingErrorAction.REPORT);
            String text = decoder.decode(ByteBuffer.wrap(bytes)).toString();
            String firstLine = text.split("\\R", 2)[0];
            if (firstLine.startsWith(BOM)) {
                firstLine = firstLine.substring(1);
            }
            return firstLine.contains(CSV_HEADER_MARKER);
        } catch (java.nio.charset.CharacterCodingException exception) {
            return false;
        }
    }

    private Path createTempFile() {
        try {
            Path directory = properties.downloadDir() == null
                ? Path.of(System.getProperty("java.io.tmpdir"))
                : Path.of(properties.downloadDir());
            Files.createDirectories(directory);
            return Files.createTempFile(directory, "olle_course_", ".csv");
        } catch (IOException exception) {
            throw new WalkCourseImportException(WalkCourseImportErrorCode.DOWNLOAD_FAILED, exception, "임시 파일 생성");
        }
    }

    private void deleteQuietly(Path path) {
        try {
            Files.deleteIfExists(path);
        } catch (IOException exception) {
            log.warn("olle course temp file delete failed path={} reason={}", path, exception.getMessage());
        }
    }
}
