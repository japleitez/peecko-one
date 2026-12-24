package com.peecko.one.repository;

import com.peecko.one.domain.ApsPlan;
import com.peecko.one.domain.enumeration.PlanState;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

/**
 * Spring Data JPA repository for the ApsPlan entity.
 */
@SuppressWarnings("unused")
@Repository
public interface ApsPlanRepository extends JpaRepository<ApsPlan, Long>, JpaSpecificationExecutor<ApsPlan> {
    @Query("from ApsPlan p left join fetch p.customer where p.id = :id")
    Optional<ApsPlan> loadById(@Param("id") Long id);

    @Query("from ApsPlan p left join fetch p.customer where p.agencyId = :agencyId")
    List<ApsPlan> getByAgency(@Param("agencyId") Long agencyId);

    @Query("from ApsPlan p left join fetch p.customer where p.agencyId = :agencyId and p.state in (:states)")
    List<ApsPlan> getByAgencyAndStates(@Param("agencyId") Long agencyId, @Param("states") List<PlanState> states);

    @Query(
        "from ApsPlan p join fetch p.customer where p.agencyId = :agencyId and p.state = 'ACTIVE' and p.starts <= :starts and (p.ends is null or p.ends >= :ends)"
    )
    List<ApsPlan> getByAgencyAndDatesAndActive(
        @Param("agencyId") Long agencyId,
        @Param("starts") LocalDate starts,
        @Param("ends") LocalDate ends
    );

    @Query(
        "from ApsPlan p join fetch p.customer where p.contract = :contract and p.state = 'ACTIVE' and p.starts <= :starts and (p.ends is null or p.ends >= :ends)"
    )
    List<ApsPlan> getByContractAndDatesAndActive(
        @Param("contract") String contract,
        @Param("starts") LocalDate starts,
        @Param("ends") LocalDate ends
    );

    /** Contracts made of the given prefix followed by exactly two characters, whatever the customer or agency. */
    @Query(
        "select p.contract from ApsPlan p where length(p.contract) = length(:prefix) + 2 and substring(p.contract, 1, length(:prefix)) = :prefix"
    )
    List<String> findContractsByPrefix(@Param("prefix") String prefix);

    @Query("from ApsPlan p join fetch p.customer where p.state = 'ACTIVE' and p.ends is not null and p.ends < :today")
    List<ApsPlan> getActivePlansToClose(@Param("today") LocalDate today);
}
