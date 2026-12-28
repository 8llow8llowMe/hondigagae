package com.hondigagae.domainlayer.favorite.adapter.out.client;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.hondigagae.common.dto.Response;
import com.hondigagae.domainlayer.favorite.adapter.out.client.feign.FavoritePlaceLookupClient;
import com.hondigagae.domainlayer.favorite.adapter.out.client.feign.dto.FavoritePlaceClientResponse;
import com.hondigagae.domainlayer.favorite.adapter.out.client.support.FavoriteInternalResponseSupport;
import com.hondigagae.domainlayer.favorite.application.port.out.query.FavoritePlaceQueryResult;
import io.github.resilience4j.circuitbreaker.CircuitBreakerRegistry;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/**
 * tour-service 내부 후보 응답의 유형 코드와 사진 이용 조건(#1546)이 어댑터를 지나 QueryResult 로 건너오는지 고정한다.
 *
 * <p>Feign DTO 는 {@code ignoreUnknown = true} 라 칸 이름이 원천과 어긋나도 오류 없이 null 이 된다. 그래서 원천 응답
 * 모양의 JSON 을 실제로 역직렬화해 넣는다 ({@code PlaceContentTypeClientAdapterTest} 와 같은 이유).
 */
class FavoritePlaceLookupClientAdapterTest {

    private final FavoritePlaceLookupClient client = mock(FavoritePlaceLookupClient.class);
    private final FavoritePlaceLookupClientAdapter adapter = new FavoritePlaceLookupClientAdapter(
        client, new FavoriteInternalResponseSupport(CircuitBreakerRegistry.ofDefaults()));

    @Test
    @DisplayName("내부 후보 응답의 유형 코드 · 표시명 · 사진 이용 조건이 장소 요약으로 건너오고, 없으면 null 로 둔다")
    void contentTypeCrossesTheAdapter() throws Exception {
        List<FavoritePlaceClientResponse> body = new ObjectMapper().readValue("""
            [{"placeId":200,"title":"들불축제","contentTypeCode":"FESTIVAL","contentTypeName":"축제공연행사",
              "contentTypeDescription":"축제, 공연, 행사","addr":"제주특별자치도 제주시","sourceCategory":"축제",
              "firstImage":"http://tong.visitkorea.or.kr/cms/resource/1.jpg","cpyrhtDivCd":"Type3"},
             {"placeId":300,"title":"유형 없는 곳"}]""",
            new TypeReference<>() {
            });
        when(client.getPlaceSummaries(List.of(200L, 300L))).thenReturn(Response.success(body));

        List<FavoritePlaceQueryResult> summaries = adapter.findSummaries(List.of(200L, 300L));

        assertThat(summaries).hasSize(2);
        assertThat(summaries.get(0).contentTypeCode()).isEqualTo("FESTIVAL");
        assertThat(summaries.get(0).contentTypeName()).isEqualTo("축제공연행사");
        assertThat(summaries.get(0).cpyrhtDivCd()).isEqualTo("Type3");
        assertThat(summaries.get(1).cpyrhtDivCd()).isNull();
        assertThat(summaries.get(1).contentTypeCode()).isNull();
        assertThat(summaries.get(1).contentTypeName()).isNull();
    }
}
