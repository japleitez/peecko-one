package com.peecko.one.service.specs;

import com.peecko.one.domain.*;
import jakarta.persistence.criteria.Join;
import jakarta.persistence.criteria.Root;
import jakarta.persistence.criteria.Subquery;
import org.springframework.data.jpa.domain.Specification;

public class ApsOrderSpecs extends BaseSpecs {

    public static Specification<ApsOrder> agency(Long id) {
        return (
            ((root, query, cb) -> {
                    Join<ApsOrder, ApsPlan> planJoin = root.join(ApsOrder_.APS_PLAN);
                    Join<ApsPlan, Customer> customerJoin = planJoin.join(ApsPlan_.CUSTOMER);
                    Join<Customer, Agency> agencyJoin = customerJoin.join(Customer_.AGENCY);
                    return cb.equal(agencyJoin.get(Agency_.ID), id);
                })
        );
    }

    public static Specification<ApsOrder> apsPlanId(Long id) {
        return (root, query, cb) -> cb.equal(root.get(ApsOrder_.APS_PLAN).get(ApsPlan_.ID), id);
    }

    /** Orders without an invoice. ApsOrder.invoiceNumber is not used because it survives the deletion of the invoice. */
    public static Specification<ApsOrder> notInvoiced() {
        return (root, query, cb) -> {
            Subquery<Long> invoices = query.subquery(Long.class);
            Root<Invoice> invoice = invoices.from(Invoice.class);
            invoices.select(invoice.get(Invoice_.ID)).where(cb.equal(invoice.get(Invoice_.APS_ORDER), root));
            return cb.not(cb.exists(invoices));
        };
    }

    public static Specification<ApsOrder> contractLike(String contract) {
        return (
            ((root, query, cb) -> {
                    Join<ApsOrder, ApsPlan> planJoin = root.join(ApsOrder_.APS_PLAN);
                    return cb.like(planJoin.get(ApsPlan_.CONTRACT), anyText(contract));
                })
        );
    }

    public static Specification<ApsOrder> customerLike(String code) {
        return (
            ((root, query, cb) -> {
                    Join<ApsOrder, ApsPlan> planJoin = root.join(ApsOrder_.APS_PLAN);
                    Join<ApsPlan, Customer> customerJoin = planJoin.join(ApsPlan_.CUSTOMER);
                    return cb.like(customerJoin.get(Customer_.CODE), anyText(code));
                })
        );
    }

    public static Specification<ApsOrder> period(Integer period) {
        return (((root, query, cb) -> cb.equal(root.get(ApsOrder_.PERIOD), period)));
    }

    public static Specification<ApsOrder> starts(Integer period) {
        return (((root, query, cb) -> cb.greaterThanOrEqualTo(root.get(ApsOrder_.PERIOD), period)));
    }

    public static Specification<ApsOrder> ends(Integer period) {
        return (((root, query, cb) -> cb.lessThanOrEqualTo(root.get(ApsOrder_.PERIOD), period)));
    }
}
