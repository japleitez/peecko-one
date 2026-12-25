package com.peecko.one.service;

import com.peecko.one.domain.ApsPlan;
import com.peecko.one.domain.Customer;
import com.peecko.one.domain.enumeration.PlanState;
import com.peecko.one.repository.ApsPlanRepository;
import com.peecko.one.repository.CustomerRepository;
import com.peecko.one.service.request.ApsPlanListRequest;
import com.peecko.one.service.specs.ApsPlanSpecs;
import com.peecko.one.web.rest.errors.BadRequestAlertException;
import java.time.Instant;
import java.time.LocalDate;
import java.time.Year;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

@Service
public class ApsPlanService {

    /** The contract sequence has two digits. */
    private static final int MAX_CONTRACT_SEQUENCE = 99;

    private final UserService userService;
    private final CustomerRepository customerRepository;
    private final ApsPlanRepository apsPlanRepository;

    public ApsPlanService(UserService userService, CustomerRepository customerRepository, ApsPlanRepository apsPlanRepository) {
        this.userService = userService;
        this.customerRepository = customerRepository;
        this.apsPlanRepository = apsPlanRepository;
    }

    public boolean notFound(Long id) {
        return !apsPlanRepository.existsById(id);
    }

    /**
     * Creates a plan with a generated contract and the license of its customer; the values sent by the client are ignored.
     */
    @Transactional
    public ApsPlan create(ApsPlan apsPlan) {
        validateEnds(apsPlan.getState(), apsPlan.getEnds());
        Instant now = Instant.now();
        apsPlan.setCreated(now);
        apsPlan.setUpdated(now);
        // The lock makes concurrent creations for the same customer wait, so that each one sees the previous contract
        Customer customer = Optional
            .ofNullable(apsPlan.getCustomer().getId())
            .flatMap(customerRepository::findByIdForUpdate)
            .orElseThrow(() -> new BadRequestAlertException("The customer does not exist", "apsPlan", "customernotfound"));
        if (!StringUtils.hasText(customer.getLicense())) {
            throw new BadRequestAlertException("The customer has no license", "apsPlan", "customerwithoutlicense");
        }
        apsPlan.setCustomer(customer);
        apsPlan.setLicense(customer.getLicense());
        apsPlan.setContract(nextContract(customer.getCode()));
        apsPlan.setAgencyId(customer.getAgency().getId());
        apsPlan.setCountry(customer.getCountry());
        return apsPlanRepository.save(apsPlan);
    }

    /**
     * Next free contract of a customer: customer code + current year + two-digit sequence, e.g. CUSTOMER202601.
     */
    private String nextContract(String customerCode) {
        String prefix = customerCode + Year.now();
        int next =
            1 +
            apsPlanRepository
                .findContractsByPrefix(prefix)
                .stream()
                .map(contract -> contract.substring(prefix.length()))
                .filter(sequence -> sequence.matches("[0-9]{2}"))
                .mapToInt(Integer::parseInt)
                .max()
                .orElse(0);
        if (next > MAX_CONTRACT_SEQUENCE) {
            throw new BadRequestAlertException("No contract numbers left for " + prefix, "apsPlan", "contractsexhausted");
        }
        return prefix + String.format("%02d", next);
    }

    public void deleteById(Long id) {
        if (apsPlanRepository.existsById(id)) {
            apsPlanRepository.deleteById(id);
        }
    }

    public Optional<ApsPlan> loadById(Long id) {
        return apsPlanRepository.loadById(id);
    }

    public Optional<ApsPlan> partialUpdateApsPlan(ApsPlan apsPlan) {
        return apsPlanRepository
            .findById(apsPlan.getId())
            .map(existingApsPlan -> {
                // The contract, customer and license are immutable: a different value in the request is ignored
                validateEnds(
                    Optional.ofNullable(apsPlan.getState()).orElse(existingApsPlan.getState()),
                    Optional.ofNullable(apsPlan.getEnds()).orElse(existingApsPlan.getEnds())
                );
                if (apsPlan.getPricing() != null) {
                    existingApsPlan.setPricing(apsPlan.getPricing());
                }
                if (apsPlan.getState() != null) {
                    existingApsPlan.setState(apsPlan.getState());
                }
                if (apsPlan.getStarts() != null) {
                    existingApsPlan.setStarts(apsPlan.getStarts());
                }
                if (apsPlan.getEnds() != null) {
                    existingApsPlan.setEnds(apsPlan.getEnds());
                }
                if (apsPlan.getUnitPrice() != null) {
                    existingApsPlan.setUnitPrice(apsPlan.getUnitPrice());
                }
                if (apsPlan.getNotes() != null) {
                    existingApsPlan.setNotes(apsPlan.getNotes());
                }
                existingApsPlan.setUpdated(Instant.now());
                return existingApsPlan;
            })
            .map(apsPlanRepository::save);
    }

    private void validateEnds(PlanState state, LocalDate ends) {
        if (PlanState.CLOSED.equals(state) && ends == null) {
            throw new BadRequestAlertException("An end date is required for a closed plan", "apsPlan", "endsrequired");
        }
    }

    public List<ApsPlan> getPlansByStates(List<PlanState> states) {
        Long agencyId = userService.getCurrentAgencyId();
        return apsPlanRepository.getByAgencyAndStates(agencyId, states);
    }

    public Page<ApsPlan> findAll(ApsPlanListRequest request, Pageable pageable) {
        Long agencyId = userService.getCurrentAgencyId();
        Specification<ApsPlan> spec = ApsPlanSpecs.agencyId(agencyId);
        if (StringUtils.hasText(request.getContract())) {
            spec = spec.and(ApsPlanSpecs.contract(request.getContract()));
        }
        if (Objects.nonNull(request.getCustomerId())) {
            spec = spec.and(ApsPlanSpecs.customerId(request.getCustomerId()));
        }
        if (StringUtils.hasText(request.getCustomerCode())) {
            spec = spec.and(ApsPlanSpecs.customerCode(request.getCustomerCode()));
        }
        if (Objects.nonNull(request.getState())) {
            spec = spec.and(ApsPlanSpecs.state(request.getState()));
        }
        if (Objects.nonNull(request.getStarts())) {
            spec = spec.and(ApsPlanSpecs.starts(request.getStarts()));
        }
        if (Objects.nonNull(request.getEnds())) {
            spec = spec.and(ApsPlanSpecs.ends(request.getEnds()));
        }
        return apsPlanRepository.findAll(spec, pageable);
    }
}
