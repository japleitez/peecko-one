package com.peecko.one.repository;

import com.peecko.one.domain.ApsOrder;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

/**
 * Spring Data JPA repository for the ApsOrder entity.
 */
@SuppressWarnings("unused")
@Repository
public interface ApsOrderRepository extends JpaRepository<ApsOrder, Long>, JpaSpecificationExecutor<ApsOrder> {
    @Query("select max(o.period) from ApsOrder o where o.apsPlan.id = :apsPlanId")
    Optional<Integer> findLastPeriod(@Param("apsPlanId") Long apsPlanId);

    @Query("from ApsOrder o left join fetch o.apsPlan where o.agencyId = :agencyId and o.period = :period")
    List<ApsOrder> getByAgencyAndPeriod(@Param("agencyId") Long agencyId, @Param("period") Integer period);

    @Query("from ApsOrder o left join fetch o.apsPlan where o.apsPlan.contract = :contract and o.period = :period")
    List<ApsOrder> getByContactAndPeriod(@Param("contract") String contract, @Param("period") Integer period);

    @Query("from ApsOrder o left join fetch o.apsPlan where o.agencyId = :agencyId and o.period = :period and o.apsPlan.state = 'ACTIVE'")
    List<ApsOrder> getByAgencyAndPeriodAndActive(@Param("agencyId") Long agencyId, @Param("period") Integer period);

    @Query(
        "from ApsOrder o left join fetch o.apsPlan where o.apsPlan.contract = :contract and o.period = :period and o.apsPlan.state = 'ACTIVE'"
    )
    List<ApsOrder> getByContractAndPeriodAndActive(@Param("contract") String contract, @Param("period") Integer period);

    @Query(
        "from ApsOrder o left join fetch o.apsPlan where o.customerId = :customerId and o.period between :startPeriod and :endPeriod order by o.period"
    )
    List<ApsOrder> getByCustomerAndBetweenPeriods(
        @Param("customerId") Long customerId,
        @Param("startPeriod") Integer startPeriod,
        @Param("endPeriod") Integer endPeriod
    );

    @Query("from ApsOrder o left join fetch o.apsPlan where o.customerId = :customerId and o.period >= :startPeriod order by o.period")
    List<ApsOrder> getByCustomerAndStartPeriod(@Param("customerId") Long customerId, @Param("startPeriod") Integer startPeriod);

    @Query("from ApsOrder o left join fetch o.apsPlan where o.customerId = :customerId and o.period <= :endPeriod order by o.period")
    List<ApsOrder> getByCustomerAndEndPeriod(@Param("customerId") Long customerId, @Param("endPeriod") Integer endPeriod);

    @Query("from ApsOrder o left join fetch o.apsPlan where o.apsPlan.contract = :contract")
    List<ApsOrder> getByContract(@Param("contract") String contract);
}
