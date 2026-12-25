package com.peecko.one.service.request;

import com.peecko.one.domain.enumeration.PlanState;
import java.time.LocalDate;

public class ApsPlanListRequest {

    private Long customerId;
    private String customerCode;
    private String contract;
    private PlanState state;
    private LocalDate starts;
    private LocalDate ends;

    public ApsPlanListRequest(Long customerId, String customerCode, String contract, PlanState state, LocalDate starts, LocalDate ends) {
        this.customerId = customerId;
        this.customerCode = customerCode;
        this.contract = contract;
        this.state = state;
        this.starts = starts;
        this.ends = ends;
    }

    public Long getCustomerId() {
        return customerId;
    }

    public void setCustomerId(Long customerId) {
        this.customerId = customerId;
    }

    public String getCustomerCode() {
        return customerCode;
    }

    public void setCustomerCode(String customerCode) {
        this.customerCode = customerCode;
    }

    public String getContract() {
        return contract;
    }

    public void setContract(String contract) {
        this.contract = contract;
    }

    public PlanState getState() {
        return state;
    }

    public void setState(PlanState state) {
        this.state = state;
    }

    public LocalDate getStarts() {
        return starts;
    }

    public void setStarts(LocalDate starts) {
        this.starts = starts;
    }

    public LocalDate getEnds() {
        return ends;
    }

    public void setEnds(LocalDate ends) {
        this.ends = ends;
    }

    @Override
    public String toString() {
        return (
            "ApsPlanListRequest{" +
            "customerId=" +
            customerId +
            ", customerCode='" +
            customerCode +
            '\'' +
            ", contract='" +
            contract +
            '\'' +
            ", state=" +
            state +
            ", starts=" +
            starts +
            ", ends=" +
            ends +
            '}'
        );
    }
}
