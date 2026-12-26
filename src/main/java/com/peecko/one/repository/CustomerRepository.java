package com.peecko.one.repository;

import com.peecko.one.domain.Agency;
import com.peecko.one.domain.Customer;
import com.peecko.one.domain.enumeration.CustomerState;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

/**
 * Spring Data JPA repository for the Customer entity.
 */
@SuppressWarnings("unused")
@Repository
public interface CustomerRepository extends JpaRepository<Customer, Long>, JpaSpecificationExecutor<Customer> {
    @Query("select c from Customer c left join fetch c.agency where c.id = :id and c.agency.id = :agencyId")
    Optional<Customer> loadById(@Param("id") Long id, @Param("agencyId") Long agencyId);

    /** Loads the customer and locks its row until the end of the transaction. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select c from Customer c where c.id = :id")
    Optional<Customer> findByIdForUpdate(@Param("id") Long id);

    @Query("select count(c) > 0 from Customer c where c.id = :id and c.agency.id = :agencyId")
    boolean existsInAgency(@Param("id") Long id, @Param("agencyId") Long agencyId);

    @Query("select c from Customer c left join fetch c.agency where c.code = :code")
    Optional<Customer> findByCustomerCode(@Param("code") String code);

    boolean existsByCodeIgnoreCase(String code);

    boolean existsByCodeIgnoreCaseAndIdNot(String code, Long id);

    Page<Customer> findByAgency(Agency agency, Pageable pageable);

    @Query("from Customer c left join fetch c.agency where c.agency = :agency and c.state in (:states) order by c.name")
    List<Customer> findByAgencyAndCustomerState(Agency agency, List<CustomerState> states);
}
