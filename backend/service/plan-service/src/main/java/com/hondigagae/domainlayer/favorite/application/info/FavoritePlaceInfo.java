package com.hondigagae.domainlayer.favorite.application.info;

import java.time.LocalDateTime;
import lombok.Builder;

/**
 * 즐겨찾기 목록의 원소. 장소 요약(장식)은 tour-service 조회 실패 시 null 일 수 있다 —
 * 장식이 없어도 목록 자체(placeId)는 항상 내려간다 (관용 원칙).
 */
@Builder
public record FavoritePlaceInfo(
    long placeId,
    String title,
    // tour-service ContentType 의 enum 이름. 유형이 없으면 null.
    String contentTypeCode,
    String contentTypeName,
    String addr,
    String petAllowanceName,
    Boolean indoor,
    String firstImage,
    // 대표 이미지의 이용 조건(Type1 · Type3). 원천에 없으면 null.
    String cpyrhtDivCd,
    LocalDateTime savedAt
) {

}
