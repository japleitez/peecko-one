package com.peecko.one.service.request;

public class ApsOrderListRequest {

    private String contract;
    private String customer;
    private Integer period;
    private Integer starts;
    private Integer ends;
    private Long apsPlanId;
    private boolean notInvoiced;

    public ApsOrderListRequest(
        String customer,
        String contract,
        Integer period,
        Integer starts,
        Integer ends,
        Long apsPlanId,
        boolean notInvoiced
    ) {
        this.customer = customer;
        this.contract = contract;
        this.period = period;
        this.starts = starts;
        this.ends = ends;
        this.apsPlanId = apsPlanId;
        this.notInvoiced = notInvoiced;
    }

    public String getContract() {
        return contract;
    }

    public void setContract(String contract) {
        this.contract = contract;
    }

    public String getCustomer() {
        return customer;
    }

    public void setCustomer(String customer) {
        this.customer = customer;
    }

    public Integer getPeriod() {
        return period;
    }

    public void setPeriod(Integer period) {
        this.period = period;
    }

    public Integer getStarts() {
        return starts;
    }

    public void setStarts(Integer starts) {
        this.starts = starts;
    }

    public Integer getEnds() {
        return ends;
    }

    public void setEnds(Integer ends) {
        this.ends = ends;
    }

    public Long getApsPlanId() {
        return apsPlanId;
    }

    public void setApsPlanId(Long apsPlanId) {
        this.apsPlanId = apsPlanId;
    }

    public boolean isNotInvoiced() {
        return notInvoiced;
    }

    public void setNotInvoiced(boolean notInvoiced) {
        this.notInvoiced = notInvoiced;
    }

    @Override
    public String toString() {
        return (
            "ApsOrderListRequest{" +
            "contract='" +
            contract +
            '\'' +
            ", customer=" +
            customer +
            ", period=" +
            period +
            ", starts=" +
            starts +
            ", ends=" +
            ends +
            ", apsPlanId=" +
            apsPlanId +
            ", notInvoiced=" +
            notInvoiced +
            '}'
        );
    }
}
