package com.hondigagae.domainlayer.place.adapter.in.web.presenter;

import static org.assertj.core.api.Assertions.assertThat;

import com.hondigagae.domainlayer.place.adapter.in.web.dto.item.NearbyPlaceItem;
import com.hondigagae.domainlayer.place.adapter.in.web.dto.item.PlaceItem;
import com.hondigagae.domainlayer.place.adapter.in.web.dto.response.NearbyPlaceResponse;
import com.hondigagae.domainlayer.place.adapter.in.web.dto.response.PlaceDetailResponse;
import com.hondigagae.domainlayer.place.application.info.NearbyPlaceInfo;
import com.hondigagae.domainlayer.place.application.info.NearbyPlacesInfo;
import com.hondigagae.domainlayer.place.application.info.PlaceDetailInfo;
import com.hondigagae.domainlayer.place.application.info.PlaceSummariesInfo;
import com.hondigagae.domainlayer.place.application.info.PlaceSummaryInfo;
import com.hondigagae.domainlayer.place.application.model.NearbyPlaceCriteria;
import com.hondigagae.domainlayer.place.domain.enums.ContentType;
import com.hondigagae.domainlayer.place.domain.enums.PlaceSource;
import com.hondigagae.domainlayer.place.domain.model.Place;
import com.hondigagae.persistence.dto.SliceResponse;
import com.hondigagae.shared.travel.place.PetAllowanceType;
import java.math.BigDecimal;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/**
 * 장소 상세 응답 변환 검증.
 *
 * <p>여기서 지키는 것은 두 가지다 — <b>원천에 없는 값이 있는 값처럼 내려가지 않는 것</b>(이슈 #17)과
 * <b>목록에만 있던 세 필드가 상세에도 오는 것</b>(이슈 #16). 둘 다 컴파일로 잡히지 않고 실제 호출
 * 없이는 드러나지 않아서 여기에 고정한다.
 */
class PlacePresenterTest {

    private final PlacePresenter presenter = new PlacePresenter();

    /** 문화정보원 원천 장소 — {@code contentId} 가 null 이고 세 필드는 채워져 있다 */
    private static Place.PlaceBuilder culturePortalPlace() {
        return Place.builder()
            .id(212481712381923328L)
            .source(PlaceSource.CULTURE_PORTAL)
            .sourceKey("culture-1")
            .sourceCategory("카페")
            .contentId(null)
            .contentTypeId("39")
            .title("제주현대미술관")
            .addr1("제주특별자치도 제주시 한경면 저지14길 35")
            .lat(new BigDecimal("33.3608276172"))
            .lng(new BigDecimal("126.4106264"))
            .petAvailable(true)
            .petAllowanceType(PetAllowanceType.ALLOWED)
            .indoor(true);
    }

    private PlaceDetailResponse detailOf(Place.PlaceBuilder place) {
        return presenter.toDetailResponse(PlaceDetailInfo.builder()
            .place(place.build())
            .images(List.of())
            .build());
    }

    @Test
    @DisplayName("contentId 가 null 이면 문자열 \"null\" 이 아니라 null 로 내려간다 (#17)")
    void contentIdStaysNull() {
        PlaceDetailResponse response = detailOf(culturePortalPlace());

        assertThat(response.contentId()).isNull();
        // 회귀 방지의 핵심 — "null" 은 길이 4의 유효한 문자열이라 클라이언트 null 검사를 통과한다
        assertThat(response.contentId()).isNotEqualTo("null");
    }

    @Test
    @DisplayName("contentId 가 있으면 문자열로 내려간다 — 안전 정수 범위를 넘기 때문이다")
    void contentIdSerializedAsString() {
        PlaceDetailResponse response = detailOf(culturePortalPlace()
            .source(PlaceSource.TOUR_API)
            .contentId(126439L));

        assertThat(response.contentId()).isEqualTo("126439");
    }

    @Test
    @DisplayName("placeId 도 문자열이다 — @Id 라 null 이 될 수 없다")
    void placeIdSerializedAsString() {
        assertThat(detailOf(culturePortalPlace()).placeId()).isEqualTo("212481712381923328");
    }

    @Test
    @DisplayName("indoor · sourceCategory · sourceName 이 상세 응답에 담긴다 (#16)")
    void detailCarriesListOnlyFields() {
        PlaceDetailResponse response = detailOf(culturePortalPlace());

        assertThat(response.indoor()).isTrue();
        assertThat(response.sourceCategory()).isEqualTo("카페");
        // 원천 코드가 아니라 표시명이다 — 목록(PlaceItem)과 같은 매핑을 쓴다
        assertThat(response.sourceName()).isEqualTo("문화정보원");
    }

    @Test
    @DisplayName("indoor 는 null 을 유지한다 — \"정보 없음\" 과 \"실외\" 는 다르다 (#16)")
    void indoorStaysNull() {
        PlaceDetailResponse response = detailOf(culturePortalPlace().indoor(null));

        assertThat(response.indoor()).isNull();
    }

    @Test
    @DisplayName("sourceCategory 가 없는 원천이면 null 로 내려간다 — 빈 문자열을 만들지 않는다")
    void sourceCategoryStaysNull() {
        PlaceDetailResponse response = detailOf(culturePortalPlace().sourceCategory(null));

        assertThat(response.sourceCategory()).isNull();
    }

    @Test
    @DisplayName("petRestriction 은 Info 가 해석한 값을 싣는다 — place 의 원천 원문이 아니다 (#1523)")
    void detailCarriesInterpretedPetRestriction() {
        // 원천 원문이 자리표시여도 Processor 가 null 로 읽었으면 null 이 나가야 한다. Presenter 가 원문을 다시 집어 오면 안 된다.
        PlaceDetailResponse placeholder = presenter.toDetailResponse(PlaceDetailInfo.builder()
            .place(culturePortalPlace().petRestriction("해당없음").build())
            .petRestriction(null)
            .images(List.of())
            .build());
        PlaceDetailResponse stated = presenter.toDetailResponse(PlaceDetailInfo.builder()
            .place(culturePortalPlace().indoor(false).petRestriction(" 야외만 반려동물 동반 가능 ").build())
            .petRestriction("야외만 반려동물 동반 가능")
            .images(List.of())
            .build());

        assertThat(placeholder.petRestriction()).isNull();
        assertThat(stated.petRestriction()).isEqualTo("야외만 반려동물 동반 가능");
        assertThat(stated.indoor()).isFalse();
    }

    @Test
    @DisplayName("거리순 목록이면 항목에 distanceMeters 가 실린다 (#1202)")
    void distanceListCarriesDistanceMeters() {
        SliceResponse<PlaceItem> response = presenter.toSliceResponse(
            new PlaceSummariesInfo(List.of(summary().distanceMeters(820).build()), true));

        assertThat(response.contents()).extracting(PlaceItem::distanceMeters).containsExactly(820);
        assertThat(response.hasNext()).isTrue();
    }

    @Test
    @DisplayName("좌표 없는 목록이면 distanceMeters 는 null 이다 — 0 으로 접지 않는다 (#1202)")
    void idOrderListKeepsDistanceNull() {
        SliceResponse<PlaceItem> response = presenter.toSliceResponse(
            new PlaceSummariesInfo(List.of(summary().build()), false));

        assertThat(response.contents()).extracting(PlaceItem::distanceMeters).containsOnlyNulls();
    }

    @Test
    @DisplayName("주변 검색의 안쪽 place 에는 distanceMeters 가 없다 — 거리는 바깥 항목이 말한다 (#1202)")
    void nearbyInnerPlaceHasNoDistance() {
        NearbyPlaceResponse response = presenter.toNearbyResponse(
            new NearbyPlacesInfo(List.of(NearbyPlaceInfo.builder().place(summary().build()).distanceMeters(450).build()), 1),
            NearbyPlaceCriteria.builder().lat(33.25).lng(126.41).radius(5_000).size(15).build());

        NearbyPlaceItem item = response.places().get(0);
        assertThat(item.distanceMeters()).isEqualTo(450);
        assertThat(item.place().distanceMeters()).isNull();
    }

    @Test
    @DisplayName("목록 항목에 대표 사진의 이용 조건이 실리고, 원천에 없으면 null 이다 (#1546)")
    void listCarriesPhotoLicense() {
        SliceResponse<PlaceItem> response = presenter.toSliceResponse(new PlaceSummariesInfo(
            List.of(summary().cpyrhtDivCd("Type3").build(), summary().build()), false));

        assertThat(response.contents()).extracting(PlaceItem::cpyrhtDivCd).containsExactly("Type3", null);
    }

    private static PlaceSummaryInfo.PlaceSummaryInfoBuilder summary() {
        return PlaceSummaryInfo.builder()
            .placeId(126_434L)
            .contentType(ContentType.RESTAURANT)
            .title("중문 식당")
            .petAllowanceType(PetAllowanceType.ALLOWED);
    }
}
