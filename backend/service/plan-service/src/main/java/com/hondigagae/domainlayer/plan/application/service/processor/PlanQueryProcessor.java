package com.hondigagae.domainlayer.plan.application.service.processor;

import com.hondigagae.domainlayer.plan.application.exception.PlanErrorCode;
import com.hondigagae.domainlayer.plan.application.exception.PlanException;
import com.hondigagae.domainlayer.plan.application.info.PlanCompanionSummaryInfo;
import com.hondigagae.domainlayer.plan.application.info.PlanInfo;
import com.hondigagae.domainlayer.plan.application.info.PlanItemInfo;
import com.hondigagae.domainlayer.plan.application.info.PlanItemPlaceInfo;
import com.hondigagae.domainlayer.plan.application.info.PlanItemWalkCourseInfo;
import com.hondigagae.domainlayer.plan.application.info.PlanSummaryInfo;
import com.hondigagae.domainlayer.plan.application.port.out.PlanItemRepositoryPort;
import com.hondigagae.domainlayer.plan.application.port.out.PlanPetRepositoryPort;
import com.hondigagae.domainlayer.plan.application.port.out.PlanPlaceLookupPort;
import com.hondigagae.domainlayer.plan.application.port.out.PlanRepositoryPort;
import com.hondigagae.domainlayer.plan.application.port.out.PlanWalkCourseQueryPort;
import com.hondigagae.domainlayer.plan.application.port.out.query.PlanItemCountQueryResult;
import com.hondigagae.domainlayer.plan.application.port.out.query.PlanPlaceSummaryQueryResult;
import com.hondigagae.domainlayer.plan.application.port.out.query.PlanWalkCourseSummaryQueryResult;
import com.hondigagae.domainlayer.plan.domain.model.Plan;
import com.hondigagae.domainlayer.plan.domain.model.PlanItem;
import com.hondigagae.domainlayer.plan.domain.model.PlanPet;
import com.hondigagae.shared.travel.plan.PlanItemType;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Slice;
import org.springframework.stereotype.Component;

@Slf4j
@Component
@RequiredArgsConstructor
public class PlanQueryProcessor {

    private final PlanRepositoryPort planRepositoryPort;
    private final PlanItemRepositoryPort planItemRepositoryPort;
    private final PlanPetRepositoryPort planPetRepositoryPort;
    private final PlanPlaceLookupPort planPlaceLookupPort;
    private final PlanWalkCourseQueryPort planWalkCourseQueryPort;

    /**
     * 본인 소유의 활성 일정을 조회한다.
     * 타인 소유 일정은 존재 자체를 노출하지 않기 위해 동일하게 404 로 처리한다.
     */
    public Plan getOwnedPlan(long memberId, long planId) {
        return planRepositoryPort.findActiveById(planId)
            .filter(plan -> plan.isOwnedBy(memberId))
            .orElseThrow(() -> new PlanException(PlanErrorCode.NOT_FOUND_PLAN));
    }

    /**
     * 이 회원이 이 AI 일정 생성 작업을 담아 만든 살아 있는 일정 (#970).
     *
     * <p>담기 멱등(웹 생성)과 잡 조회의 {@code committedPlanId}(내부 API)가 <b>같은 판정</b>을 쓴다 —
     * 두 경로가 따로 물으면 "담기는 이미 담았다며 기존 일정을 주는데 잡 화면은 담기 전" 같은 어긋남이 생긴다.
     * jobId 의 실재·소유는 검증하지 않는다(plan → ai 호출은 순환이다). 조회가 memberId 를 조건으로 거므로
     * 남의 jobId 를 넣어도 자기 네임스페이스에서만 찾는다.
     */
    public Optional<Plan> findAiCommittedPlan(long memberId, String sourceAiJobId) {
        return planRepositoryPort.findActiveBySourceAiJobId(memberId, sourceAiJobId);
    }

    /**
     * 일정의 동행 반려견 목록. 조인 테이블이 비어 있는 옛 일정은 {@code Plan.resolvePetIds} 가
     * 대표 한 마리로 읽는다 — 날씨 브리핑처럼 상세 조회를 거치지 않는 경로도 이 메서드를 쓴다.
     */
    public List<Long> getPetIds(Plan plan) {
        return plan.resolvePetIds(planPetRepositoryPort.findByPlanId(plan.id()));
    }

    public List<PlanItem> getPlanItems(Plan plan) {
        return planItemRepositoryPort.findByPlanId(plan.id());
    }

    /**
     * 장소 요약이 붙은 일정 상세 (이슈 #86).
     *
     * <p>{@code PlanDetailResponse} 를 내려주는 경로는 <b>전부 이 메서드를 쓴다.</b> 조회에만
     * 붙이면 같은 DTO 가 진입 경로에 따라 주소를 갖거나 안 갖게 되고, 프론트는 항목을 편집한
     * 직후에만 주소가 사라지는 화면을 보게 된다.
     *
     * <p><b>{@link #getPlanInfo} 와 나눠 둔 이유</b>: 내부 outline 조회와 응급 브리핑은 요약이
     * 필요 없고, 브리핑은 자기 몫의 조회를 이미 한다 — 한 메서드로 합치면 그 두 경로에 쓰지 않는
     * 원격 호출이 생긴다.
     */
    public PlanInfo getPlanDetailInfo(Plan plan) {
        List<PlanItem> items = planItemRepositoryPort.findByPlanId(plan.id());
        Map<Long, PlanPlaceSummaryQueryResult> summaries = findPlaceSummaries(items);
        Map<Long, PlanWalkCourseSummaryQueryResult> walkCourses = findWalkCourseSummaries(items);

        return toPlanInfo(plan, items.stream()
            .map(item -> toItemInfo(item, findSummary(summaries, item), findWalkCourse(walkCourses, item)))
            .toList());
    }

    public PlanInfo getPlanInfo(Plan plan) {
        List<PlanItemInfo> items = planItemRepositoryPort.findByPlanId(plan.id()).stream()
            .map(item -> toItemInfo(item, null, null))
            .toList();

        return toPlanInfo(plan, items);
    }

    /**
     * 항목이 가리키는 장소를 <b>한 번에</b> 받아 온다 — 항목마다 부르면 일정 하나 조회에 HTTP
     * 왕복이 항목 수만큼 생긴다 (이 이슈가 프론트에서 없애려는 것과 같은 문제다).
     *
     * <p>중복을 제거한다: 며칠 연속 같은 숙소를 담으면 같은 아이디가 여러 번 나온다.
     */
    private Map<Long, PlanPlaceSummaryQueryResult> findPlaceSummaries(List<PlanItem> items) {
        List<Long> placeIds = items.stream()
            .map(PlanQueryProcessor::placeTargetIdOf)
            .filter(Objects::nonNull)
            .distinct()
            .toList();

        if (placeIds.isEmpty()) {
            return Map.of();
        }

        /*
          **tour-service 장애를 일정 상세 조회 실패로 번지게 하지 않는다.** 일정은 우리 DB 의
          자료이고 장소 요약은 장식이다 — 요약을 못 받았다고 사용자가 자기 일정을 못 보게 되면
          안 된다. 즐겨찾기 목록이 같은 판단을 이미 했다 (services/plan-service.md).

          응급 브리핑은 반대로 삼키지 않는다. 그쪽은 시설 없는 브리핑이 "가까운 병원이 없다" 는
          착각을 주기 때문이다 — 여기는 주소가 빈 행일 뿐이다.
        */
        try {
            return planPlaceLookupPort.findSummaries(placeIds).stream()
                // 병합 규칙을 명시한다. 오늘은 PK in 조회라 키가 겹칠 수 없지만, 인자 3개짜리
                // toMap 은 키 충돌에 IllegalStateException 을 던지고 그것은 PlanException 이
                // 아니라 **아래 catch 에 걸리지 않고 500 으로 나간다** — "요약은 장식이라 항목은
                // 남긴다" 는 이 메서드의 설계 의도와 정반대다. 대상 쿼리가 조인으로 바뀌는 날
                // 조용히 깨질 자리라 먼저 닫아 둔다 (코스 요약도 같다).
                .collect(Collectors.toMap(PlanPlaceSummaryQueryResult::placeId, Function.identity(),
                    (first, second) -> first));
        } catch (PlanException exception) {
            log.warn("Plan item place decoration failed, returning items without place. errorCode={}",
                exception.getErrorCode().getCode());
            return Map.of();
        }
    }

    /**
     * 장소를 가리키지 않는 항목은 <b>지도를 뒤지지 않는다.</b>
     *
     * <p>{@code summaries.get(null)} 로 쓰면 안 된다 — 요약이 하나도 없을 때 {@code Map.of()} 를
     * 돌려주는데 그 불변 맵은 {@code get(null)} 에 <b>NPE 를 던진다</b> ({@code HashMap} 과 다르다).
     * 항목이 전부 이동인 일정에서 상세 조회가 통째로 죽는 경로였다 (테스트로 잡았다).
     */
    private static PlanPlaceSummaryQueryResult findSummary(
        Map<Long, PlanPlaceSummaryQueryResult> summaries, PlanItem item) {
        Long placeId = placeTargetIdOf(item);
        return placeId == null ? null : summaries.get(placeId);
    }

    /**
     * 장소로 조회할 수 있는 {@code targetId} 만 돌려준다.
     *
     * <p>판정은 {@code PlanItemType} 이 갖고 있다 — {@code WALK} 의 {@code targetId} 는
     * {@code walk_course.id} 라 장소로 조회하면 남의 아이디로 없는 장소를 찾는다.
     */
    private static Long placeTargetIdOf(PlanItem item) {
        return item.itemType().isPlaceTarget() ? item.targetId() : null;
    }

    /**
     * 산책 코스로 조회할 수 있는 {@code targetId} 만 돌려준다 (이슈 #619).
     *
     * <p>{@link #placeTargetIdOf} 와 짝이다 — {@code WALK} 의 {@code targetId} 는
     * {@code walk_course.id} 이고, 나머지 유형의 {@code targetId} 는 {@code place.id} 라
     * 코스로 물으면 남의 아이디로 없는 코스를 찾는다.
     */
    private static Long walkTargetIdOf(PlanItem item) {
        return item.itemType() == PlanItemType.WALK ? item.targetId() : null;
    }

    /**
     * 항목이 가리키는 산책 코스를 <b>한 번에</b> 받아 온다 — 장소 요약과 같은 이유다.
     *
     * <p>중복을 제거한다: 왕복 산책처럼 같은 코스를 하루에 두 번 담는 일정이 있다.
     */
    private Map<Long, PlanWalkCourseSummaryQueryResult> findWalkCourseSummaries(List<PlanItem> items) {
        List<Long> walkCourseIds = items.stream()
            .map(PlanQueryProcessor::walkTargetIdOf)
            .filter(Objects::nonNull)
            .distinct()
            .toList();

        if (walkCourseIds.isEmpty()) {
            return Map.of();
        }

        /*
          **tour-service 장애를 일정 상세 조회 실패로 번지게 하지 않는다.** 일정은 우리 DB 의
          자료이고 코스 요약은 장식이다 — 요약을 못 받았다고 사용자가 자기 일정을 못 보게 되면
          안 된다. 바로 위 장소 요약이 같은 판단을 이미 했다 (services/plan-service.md).
        */
        try {
            return planWalkCourseQueryPort.findSummaries(walkCourseIds).stream()
                // 병합 규칙은 장소 요약과 같은 이유로 명시한다 (바로 위 주석).
                .collect(Collectors.toMap(PlanWalkCourseSummaryQueryResult::walkCourseId, Function.identity(),
                    (first, second) -> first));
        } catch (PlanException exception) {
            log.warn("Plan item walk course decoration failed, returning items without walk course. errorCode={}",
                exception.getErrorCode().getCode());
            return Map.of();
        }
    }

    /**
     * 산책이 아닌 항목은 <b>코스 목록을 뒤지지 않는다.</b>
     *
     * <p>{@code walkCourses.get(null)} 로 쓰면 안 된다 — 요약이 하나도 없을 때 돌려주는
     * {@code Map.of()} 는 {@code get(null)} 에 <b>NPE 를 던진다</b> ({@code HashMap} 과 다르다).
     * 장소 요약이 같은 경로로 한 번 죽었다 ({@link #findSummary} 주석).
     */
    private static PlanWalkCourseSummaryQueryResult findWalkCourse(
        Map<Long, PlanWalkCourseSummaryQueryResult> walkCourses, PlanItem item) {
        Long walkCourseId = walkTargetIdOf(item);
        return walkCourseId == null ? null : walkCourses.get(walkCourseId);
    }

    private PlanInfo toPlanInfo(Plan plan, List<PlanItemInfo> items) {
        return PlanInfo.builder()
            .planId(plan.id())
            .petId(plan.petId())
            .petIds(getPetIds(plan))
            .areaCode(plan.areaCode())
            .sigunguCode(plan.sigunguCode())
            .title(plan.title())
            .startDate(plan.startDate())
            .endDate(plan.endDate())
            .budget(plan.budget())
            .status(plan.status())
            .totalDays(plan.totalDays())
            .items(items)
            .sourceAiJobId(plan.sourceAiJobId())
            .build();
    }

    /**
     * 목록의 동행 반려견과 항목 수는 각각 <b>한 번의 in 절 질의</b>로 붙인다 — 일정마다 따로 읽으면
     * 페이지 크기(최대 50)만큼 쿼리가 늘어난다 (coding-conventions §9-7). 항목이 없는 일정은
     * 집계 결과에 행이 없으므로 0 으로 읽는다.
     */
    public Slice<PlanSummaryInfo> getMyPlans(long memberId, Long petId, Long lastPlanId, int size) {
        long cursor = lastPlanId == null ? Long.MAX_VALUE : lastPlanId;
        Slice<Plan> plans = planRepositoryPort.findMyPlans(memberId, petId, cursor, size);

        List<Long> planIds = plans.getContent().stream().map(Plan::id).toList();
        Map<Long, List<PlanPet>> petsByPlanId = planPetRepositoryPort.findByPlanIds(planIds).stream()
            .collect(Collectors.groupingBy(PlanPet::planId));
        Map<Long, Integer> itemCountByPlanId = planItemRepositoryPort.countByPlanIds(planIds).stream()
            .collect(Collectors.toMap(PlanItemCountQueryResult::planId, result -> Math.toIntExact(result.itemCount())));

        return plans.map(plan -> toSummaryInfo(plan, plan.resolvePetIds(petsByPlanId.get(plan.id())),
            itemCountByPlanId.getOrDefault(plan.id(), 0)));
    }

    /**
     * 반려견 삭제 확인창 집계 (#972) — 이 아이를 지우면 어느 일정이 어떻게 바뀌는가.
     *
     * <p><b>정리 규칙과 같은 선을 쓴다</b>({@code PlanPetDetachProcessor}). 편집 가능 여부는
     * {@link com.hondigagae.domainlayer.plan.domain.enums.PlanStatus#isCompanionEditable()} 하나로 가르고,
     * "유일한 동행" 은 R3 가 발동하는 조건 — 동행 목록({@link Plan#resolvePetIds})이 이 아이 한 마리뿐인
     * 일정 — 과 같다. 조인 테이블 행이 없는 옛 일정도 대표 한 마리가 곧 목록이라 여기에 든다.
     * 확인창이 말한 것과 실제 정리 결과가 어긋나면 사용자는 확인창을 믿지 않게 된다.
     *
     * <p>조회는 일정 목록 한 번 + 조인 테이블 {@code in} 절 한 번이다 (§9-7). 타인의 petId 는
     * {@code member_id} 조건에 걸려 자연히 0 으로 나온다 — 존재 여부를 따로 알려 주지 않는다.
     */
    public PlanCompanionSummaryInfo getCompanionSummary(long memberId, long petId) {
        List<Plan> plans = planRepositoryPort.findPlansWithPet(memberId, petId);
        List<Plan> editablePlans = plans.stream().filter(plan -> plan.status().isCompanionEditable()).toList();
        int completedPlanCount = plans.size() - editablePlans.size();

        int soleCompanionPlanCount = 0;
        if (!editablePlans.isEmpty()) {
            Map<Long, List<PlanPet>> petsByPlanId = planPetRepositoryPort
                .findByPlanIds(editablePlans.stream().map(Plan::id).toList()).stream()
                .collect(Collectors.groupingBy(PlanPet::planId));
            soleCompanionPlanCount = (int) editablePlans.stream()
                .filter(plan -> List.of(petId).equals(plan.resolvePetIds(petsByPlanId.get(plan.id()))))
                .count();
        }

        return PlanCompanionSummaryInfo.builder()
            .petId(petId)
            .editablePlanCount(editablePlans.size())
            .soleCompanionPlanCount(soleCompanionPlanCount)
            .completedPlanCount(completedPlanCount)
            .build();
    }

    private PlanItemInfo toItemInfo(
        PlanItem item, PlanPlaceSummaryQueryResult summary, PlanWalkCourseSummaryQueryResult walkCourse) {
        return PlanItemInfo.builder()
            .planItemId(item.id())
            .day(item.day())
            .sequence(item.sequence())
            .itemType(item.itemType())
            .targetId(item.targetId())
            .title(item.title())
            .memo(item.memo())
            .startTime(item.startTime())
            .visited(item.visited())
            .place(toPlaceInfo(summary))
            .walkCourse(toWalkCourseInfo(walkCourse))
            .build();
    }

    /**
     * 요약이 없으면 null 이다. 노출 불가(병합·delisted) 장소라 목록에서 빠진 경우인데,
     * <b>항목 자체는 남긴다</b> — 사용자가 담아 둔 자료다.
     */
    private PlanItemPlaceInfo toPlaceInfo(PlanPlaceSummaryQueryResult summary) {
        if (summary == null) {
            return null;
        }
        return PlanItemPlaceInfo.builder()
            .addr1(summary.addr())
            .indoor(summary.indoor())
            .firstImage(summary.firstImage())
            .cpyrhtDivCd(summary.cpyrhtDivCd())
            .lat(summary.lat())
            .lng(summary.lng())
            // 이미 받는 내부 후보 응답의 칸이라 원격 호출은 늘지 않는다 (#1461)
            .contentTypeCode(summary.contentTypeCode())
            .contentTypeName(summary.contentTypeName())
            .contentTypeDescription(summary.contentTypeDescription())
            .sourceCategory(summary.sourceCategory())
            .build();
    }

    /**
     * 요약이 없으면 null 이다. 없는 코스를 가리키는 {@code targetId}(저장 시 검증되지 않는다)
     * 이거나 tour-service 가 답하지 못한 경우인데, <b>항목 자체는 남긴다</b> — 사용자가 담아 둔
     * 자료다.
     */
    private PlanItemWalkCourseInfo toWalkCourseInfo(PlanWalkCourseSummaryQueryResult walkCourse) {
        if (walkCourse == null) {
            return null;
        }
        return PlanItemWalkCourseInfo.builder()
            .name(walkCourse.name())
            .courseLabel(walkCourse.courseLabel())
            .distanceKm(walkCourse.distanceKm())
            .durationText(walkCourse.durationText())
            .durationMaxMinutes(walkCourse.durationMaxMinutes())
            .lat(walkCourse.lat())
            .lng(walkCourse.lng())
            .firstImage(walkCourse.firstImage())
            .fitsActivityLevels(walkCourse.fitsActivityLevels().stream()
                .map(fit -> PlanItemWalkCourseInfo.ActivityFit.builder()
                    .code(fit.code())
                    .name(fit.name())
                    .description(fit.description())
                    .build())
                .toList())
            .build();
    }

    private PlanSummaryInfo toSummaryInfo(Plan plan, List<Long> petIds, int itemCount) {
        return PlanSummaryInfo.builder()
            .planId(plan.id())
            .petId(plan.petId())
            .petIds(petIds)
            .areaCode(plan.areaCode())
            .title(plan.title())
            .startDate(plan.startDate())
            .endDate(plan.endDate())
            .status(plan.status())
            .itemCount(itemCount)
            .build();
    }
}
