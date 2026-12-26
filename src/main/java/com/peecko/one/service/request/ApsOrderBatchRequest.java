package com.peecko.one.service.request;

import com.peecko.one.domain.ApsPlan;
import org.springframework.util.StringUtils;

/**
 * Selects the plans of a batch action: all plans of the agency, or only those of a customer and/or a contract.
 *
 * @param period the period (YYYYMM), required.
 * @param customerId the id of a customer, or null for all customers.
 * @param contract the exact contract of a plan, or null for all plans.
 */
public record ApsOrderBatchRequest(Integer period, Long customerId, String contract) {
    public boolean includes(ApsPlan apsPlan) {
        return (
            (customerId == null || customerId.equals(apsPlan.getCustomer().getId())) &&
            (!StringUtils.hasText(contract) || contract.equals(apsPlan.getContract()))
        );
    }
}
