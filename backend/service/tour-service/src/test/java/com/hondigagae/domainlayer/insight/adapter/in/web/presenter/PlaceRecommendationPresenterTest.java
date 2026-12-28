package com.hondigagae.domainlayer.insight.adapter.in.web.presenter;

import static org.assertj.core.api.Assertions.assertThat;

import com.hondigagae.domainlayer.insight.adapter.in.web.dto.item.PlaceRecommendationItem;
import com.hondigagae.domainlayer.insight.application.info.PlaceRecommendationInfo;
import com.hondigagae.domainlayer.insight.application.info.RecommendedPlaceInfo;
import com.hondigagae.domainlayer.insight.domain.model.SuitabilityScore;
import com.hondigagae.shared.travel.place.PetAllowanceType;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/** 추천 항목이 대표 사진의 이용 조건을 싣는지 고정한다 (#1546). 빠지면 화면이 변경 금지 사진을 잘라도 아무것도 실패하지 않는다. */
class PlaceRecommendationPresenterTest {

    private final PlaceRecommendationPresenter presenter = new PlaceRecommendationPresenter(new InsightPresenter());

    @Test
    @DisplayName("대표 사진의 이용 조건을 그대로 싣고, 원천에 없으면 null 로 둔다")
    void carriesPhotoLicense() {
        List<PlaceRecommendationItem> items = presenter.toResponse(PlaceRecommendationInfo.builder()
            .targetDate(LocalDate.of(2026, 10, 11))
            .places(List.of(place("Type3"), place(null)))
            .build()).items();

        assertThat(items).extracting(PlaceRecommendationItem::cpyrhtDivCd).containsExactly("Type3", null);
    }

    private static RecommendedPlaceInfo place(String cpyrhtDivCd) {
        return RecommendedPlaceInfo.builder()
            .placeId(1L)
            .contentTypeId("12")
            .title("가세오름")
            .firstImage("https://img/1.jpg")
            .cpyrhtDivCd(cpyrhtDivCd)
            .petAllowanceType(PetAllowanceType.ALLOWED)
            .score(SuitabilityScore.scored(85, List.of(), true, false))
            .indoorAlternatives(List.of())
            .build();
    }
}
