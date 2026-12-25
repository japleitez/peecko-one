package com.peecko.one.service;

import com.peecko.one.domain.*;
import com.peecko.one.domain.dto.ApsOrderInfo;
import com.peecko.one.domain.enumeration.PlanState;
import com.peecko.one.repository.*;
import com.peecko.one.service.request.ApsOrderListRequest;
import com.peecko.one.service.specs.ApsOrderSpecs;
import com.peecko.one.utils.PeriodUtils;
import com.peecko.one.web.rest.errors.BadRequestAlertException;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

@Service
public class ApsOrderService {

    private final Logger log = LoggerFactory.getLogger(ApsOrderService.class);
    private final ApsPlanRepository apsPlanRepository;
    private final ApsOrderRepository apsOrderRepository;
    private final UserService userService;

    public ApsOrderService(ApsPlanRepository apsPlanRepository, ApsOrderRepository apsOrderRepository, UserService userService) {
        this.apsPlanRepository = apsPlanRepository;
        this.apsOrderRepository = apsOrderRepository;
        this.userService = userService;
    }

    /**
     * Creates an individual order for an active plan of the given customer. The period follows the last order of the
     * plan; it is rejected if it is not the expected one, so that the user never bills another month than the one shown.
     * The license and VAT rate always come from the plan and its customer.
     */
    public ApsOrder create(ApsOrder apsOrder) {
        if (apsOrder.getCustomerId() == null) {
            throw new BadRequestAlertException("The customer is required", "apsOrder", "customerrequired");
        }
        ApsPlan apsPlan = getPlanOfCurrentAgency(apsOrder.getApsPlan() == null ? null : apsOrder.getApsPlan().getId());
        if (!Objects.equals(apsPlan.getCustomer().getId(), apsOrder.getCustomerId())) {
            throw new BadRequestAlertException("The plan does not belong to the customer", "apsOrder", "plancustomermismatch");
        }
        if (!PlanState.ACTIVE.equals(apsPlan.getState())) {
            throw new BadRequestAlertException("The plan is not active", "apsOrder", "plannotactive");
        }
        Integer nextPeriod = calculateNextPeriod(apsPlan);
        if (!nextPeriod.equals(apsOrder.getPeriod())) {
            throw new BadRequestAlertException("The next period of this plan is " + nextPeriod, "apsOrder", "periodnotnext");
        }
        apsOrder.setApsPlan(apsPlan);
        apsOrder.setAgencyId(apsPlan.getAgencyId());
        apsOrder.setCountry(apsPlan.getCountry());
        apsOrder.setLicense(apsPlan.getLicense());
        apsOrder.setVatRate(apsPlan.getCustomer().getVatRate());
        if (apsOrder.getNumberOfUsers() == null) {
            apsOrder.setNumberOfUsers(0);
        }
        return apsOrderRepository.save(apsOrder);
    }

    /** Period (YYYYMM) of the next individual order of the given plan. */
    public Integer getNextPeriod(Long apsPlanId) {
        return calculateNextPeriod(getPlanOfCurrentAgency(apsPlanId));
    }

    /** The month after the last order of the plan, or the current month if the plan has no orders. */
    private Integer calculateNextPeriod(ApsPlan apsPlan) {
        YearMonth next = apsOrderRepository
            .findLastPeriod(apsPlan.getId())
            .map(last -> PeriodUtils.parse(last).plusMonths(1))
            .orElseGet(YearMonth::now);
        return PeriodUtils.getPeriod(next);
    }

    private ApsPlan getPlanOfCurrentAgency(Long apsPlanId) {
        Long agencyId = userService.getCurrentAgencyId();
        return Optional
            .ofNullable(apsPlanId)
            .flatMap(apsPlanRepository::findById)
            .filter(plan -> Objects.equals(plan.getAgencyId(), agencyId))
            .orElseThrow(() -> new BadRequestAlertException("The plan does not exist", "apsOrder", "plannotfound"));
    }

    public ApsOrder update(ApsOrder apsOrder) {
        return apsOrderRepository.save(apsOrder);
    }

    public Optional<ApsOrder> partialUpdateApsOrder(ApsOrder apsOrder) {
        return apsOrderRepository
            .findById(apsOrder.getId())
            .map(existingApsOrder -> {
                // The customer, plan, period and VAT rate are immutable: different values in the request are ignored
                if (apsOrder.getLicense() != null) {
                    existingApsOrder.setLicense(apsOrder.getLicense());
                }
                if (apsOrder.getUnitPrice() != null) {
                    existingApsOrder.setUnitPrice(apsOrder.getUnitPrice());
                }
                return existingApsOrder;
            })
            .map(apsOrderRepository::save);
    }

    public List<ApsOrder> findAll(ApsOrderListRequest request) {
        Long agencyId = userService.getCurrentAgencyId();
        Specification<ApsOrder> spec = ApsOrderSpecs.agency(agencyId);
        if (StringUtils.hasText(request.getContract())) {
            spec = spec.and(ApsOrderSpecs.contractLike(request.getContract()));
        }
        if (StringUtils.hasText(request.getCustomer())) {
            spec = spec.and(ApsOrderSpecs.customerLike(request.getCustomer()));
        }
        if (Objects.nonNull(request.getApsPlanId())) {
            spec = spec.and(ApsOrderSpecs.apsPlanId(request.getApsPlanId()));
        }
        if (request.isNotInvoiced()) {
            spec = spec.and(ApsOrderSpecs.notInvoiced());
        }
        if (Objects.nonNull(request.getPeriod())) {
            spec = spec.and(ApsOrderSpecs.period(request.getPeriod()));
        } else {
            if (Objects.nonNull(request.getStarts())) {
                spec = spec.and(ApsOrderSpecs.starts(request.getStarts()));
            }
            if (Objects.nonNull(request.getEnds())) {
                spec = spec.and(ApsOrderSpecs.ends(request.getEnds()));
            }
        }
        return apsOrderRepository.findAll(spec);
    }

    public void deleteById(Long id) {
        if (apsOrderRepository.existsById(id)) {
            apsOrderRepository.deleteById(id);
        }
    }

    public boolean notFound(Long id) {
        return !apsOrderRepository.existsById(id);
    }

    public Optional<ApsOrder> findById(Long id) {
        return apsOrderRepository.findById(id);
    }

    public List<ApsOrder> findAll() {
        return apsOrderRepository.findAll();
    }

    public List<ApsOrderInfo> batchOrders(Integer period, String contract) {
        YearMonth yearMonth = PeriodUtils.parse(period);
        LocalDate periodEnds = yearMonth.atEndOfMonth();
        LocalDate periodStarts = yearMonth.atDay(1);
        List<ApsOrder> orders;
        List<ApsPlan> plans;
        if (StringUtils.hasText(contract)) {
            orders = apsOrderRepository.getByContactAndPeriod(contract, period);
            plans = apsPlanRepository.getByContractAndDatesAndActive(contract, periodStarts, periodEnds);
        } else {
            Long agencyId = userService.getCurrentAgencyId();
            orders = apsOrderRepository.getByAgencyAndPeriod(agencyId, period);
            plans = apsPlanRepository.getByAgencyAndDatesAndActive(agencyId, periodStarts, periodEnds);
        }
        return plans.stream().map(p -> getOrCreateApsOrder(p, orders, period)).toList();
    }

    private ApsOrderInfo getOrCreateApsOrder(ApsPlan apsPlan, List<ApsOrder> apsOrders, Integer period) {
        ApsOrder apsOrder = apsOrders.stream().filter(o -> apsPlan.equals(o.getApsPlan())).findAny().orElse(new ApsOrder());
        if (apsOrder.getId() == null) {
            apsOrder.setApsPlan(apsPlan);
            apsOrder.setPeriod(period);
            apsOrder.setLicense(apsPlan.getLicense());
            apsOrder.setUnitPrice(apsPlan.getUnitPrice());
            apsOrder.setVatRate(apsPlan.getCustomer().getVatRate());
            apsOrder.setNumberOfUsers(0);
            apsOrder.setInvoiceNumber(null);
            apsOrder.setAgencyId(apsPlan.getAgencyId());
            apsOrder.setCustomerId(apsPlan.getCustomer().getId());
            apsOrder.setCountry(apsPlan.getCustomer().getCountry());
            apsOrder = apsOrderRepository.save(apsOrder);
        }
        return ApsOrderInfo.of(apsOrder);
    }
}
