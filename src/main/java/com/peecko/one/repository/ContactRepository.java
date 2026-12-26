package com.peecko.one.repository;

import com.peecko.one.domain.Contact;
import com.peecko.one.domain.enumeration.ContactType;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

/**
 * Spring Data JPA repository for the Contact entity.
 */
@SuppressWarnings("unused")
@Repository
public interface ContactRepository extends JpaRepository<Contact, Long> {
    @Query("from Contact c left join fetch c.customer where c.id = :id and c.customer.agency.id = :agencyId")
    Optional<Contact> loadById(@Param("id") Long id, @Param("agencyId") Long agencyId);

    @Query("select count(c) > 0 from Contact c where c.id = :id and c.customer.agency.id = :agencyId")
    boolean existsInAgency(@Param("id") Long id, @Param("agencyId") Long agencyId);

    @Query("from Contact c left join fetch c.customer where c.customer.id = :customerId and c.customer.agency.id = :agencyId order by c.id")
    List<Contact> getContactsByCustomer(@Param("customerId") Long customerId, @Param("agencyId") Long agencyId);

    @Query(
        "from Contact c left join fetch c.customer where c.customer.code = :customerCode and c.customer.agency.id = :agencyId order by c.id"
    )
    List<Contact> getContactsByCustomerCode(@Param("customerCode") String customerCode, @Param("agencyId") Long agencyId);

    @Query("from Contact c left join fetch c.customer where c.customer.agency.id = :agencyId order by c.id")
    List<Contact> getContactsByAgency(@Param("agencyId") Long agencyId);

    @Query("SELECT c FROM Contact c WHERE c.customer.id = :customerId and c.type = :type")
    Optional<Contact> findByCustomerAndType(@Param("customerId") Long customerId, @Param("type") ContactType type);

    @Query("SELECT DISTINCT c.customer.id FROM Contact c WHERE c.customer.id IN :customerIds AND c.type = :type")
    Set<Long> findCustomerIdsWithContactType(@Param("customerIds") List<Long> customerIds, @Param("type") ContactType type);
}
