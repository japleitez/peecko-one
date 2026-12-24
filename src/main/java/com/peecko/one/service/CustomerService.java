package com.peecko.one.service;

import com.peecko.one.domain.Agency;
import com.peecko.one.domain.Customer;
import com.peecko.one.domain.enumeration.ContactType;
import com.peecko.one.domain.enumeration.CustomerState;
import com.peecko.one.repository.AgencyRepository;
import com.peecko.one.repository.ContactRepository;
import com.peecko.one.repository.CustomerRepository;
import com.peecko.one.service.request.CustomerListRequest;
import com.peecko.one.web.rest.errors.BadRequestAlertException;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

@Service
public class CustomerService {

    /** Length of the generated customer codes. */
    private static final int CODE_LENGTH = 10;

    private final UserService userService;

    private final AgencyRepository agencyRepository;
    private final CustomerRepository customerRepository;
    private final ContactRepository contactRepository;

    public CustomerService(
        UserService userService,
        AgencyRepository agencyRepository,
        CustomerRepository customerRepository,
        ContactRepository contactRepository
    ) {
        this.userService = userService;
        this.agencyRepository = agencyRepository;
        this.customerRepository = customerRepository;
        this.contactRepository = contactRepository;
    }

    public Customer create(Customer customer) {
        if (customerRepository.existsByCodeIgnoreCase(customer.getCode())) {
            throw codeAlreadyUsed(customer.getCode());
        }
        customer.setAgency(currentAgency());
        updateDates(customer);
        return customerRepository.save(customer);
    }

    public Customer update(Customer customer) {
        validateCodeChange(customer.getCode(), customer.getId());
        customer.setAgency(currentAgency());
        updateDates(customer);
        return customerRepository.save(customer);
    }

    /**
     * Suggests a code that no customer of any agency uses yet.
     *
     * @param code the preferred code.
     * @return the preferred code in uppercase if it is free, otherwise the same code with its last characters replaced
     * by the first free number, starting at 02.
     */
    public String findAvailableCode(String code) {
        String preferred = code.trim().toUpperCase(Locale.ROOT);
        String candidate = preferred;
        for (int number = 2; customerRepository.existsByCodeIgnoreCase(candidate); number++) {
            String suffix = String.format("%02d", number);
            candidate = preferred.substring(0, Math.min(preferred.length(), CODE_LENGTH - suffix.length())) + suffix;
        }
        return candidate;
    }

    /** The agency always comes from the logged-in user, never from the request. */
    private Agency currentAgency() {
        return Optional
            .ofNullable(userService.getCurrentAgencyId())
            .flatMap(agencyRepository::findById)
            .orElseThrow(() -> new BadRequestAlertException("The current user has no agency", "customer", "noagency"));
    }

    private void validateCodeChange(String code, Long id) {
        if (customerRepository.existsByCodeIgnoreCaseAndIdNot(code, id)) {
            throw codeAlreadyUsed(code);
        }
    }

    private BadRequestAlertException codeAlreadyUsed(String code) {
        return new BadRequestAlertException("The customer code " + code + " is already in use", "customer", "codeexists");
    }

    private void updateDates(Customer customer) {
        if (CustomerState.TRIAL.equals(customer.getState())) {
            customer.setTrialed(Instant.now());
        } else if (CustomerState.ACTIVE.equals(customer.getState())) {
            customer.setActivated(Instant.now());
        } else if (CustomerState.CLOSED.equals(customer.getState())) {
            customer.setClosed(Instant.now());
        }
        if (customer.getId() == null) {
            customer.setCreated(Instant.now());
        } else {
            customer.setUpdated(Instant.now());
        }
    }

    public void delete(Long id) {
        if (!notFound(id)) {
            customerRepository.deleteById(id);
        }
    }

    /** Whether the current user's agency has no customer with this id. */
    public boolean notFound(Long id) {
        return !customerRepository.existsInAgency(id, userService.getCurrentAgencyId());
    }

    public Optional<Customer> findById(Long id) {
        return customerRepository.loadById(id, userService.getCurrentAgencyId());
    }

    public List<Customer> findByCustomerAndStates(List<CustomerState> states) {
        Long agencyId = userService.getCurrentAgencyId();
        Agency agency = agencyRepository.getReferenceById(agencyId);
        return customerRepository.findByAgencyAndCustomerState(agency, states);
    }

    public Page<Customer> findAll(CustomerListRequest request, Pageable pageable) {
        Long agencyId = userService.getCurrentAgencyId();
        Specification<Customer> spec = CustomerSpecs.agency(agencyId);
        if (StringUtils.hasText(request.getCode())) {
            spec = spec.and(CustomerSpecs.codeLike(request.getCode()));
        }
        if (StringUtils.hasText(request.getName())) {
            spec = spec.and(CustomerSpecs.nameLike(request.getName()));
        }
        if (Objects.nonNull(request.getState())) {
            spec = spec.and(CustomerSpecs.stateEqual(request.getState()));
        }
        Page<Customer> page = customerRepository.findAll(spec, pageable);
        List<Long> ids = page.getContent().stream().map(Customer::getId).toList();
        if (!ids.isEmpty()) {
            Set<Long> withPrimary = contactRepository.findCustomerIdsWithContactType(ids, ContactType.PRIMARY);
            page.getContent().forEach(c -> c.setHasPrimaryContact(withPrimary.contains(c.getId())));
        }
        return page;
    }

    public Optional<Customer> partialUpdateCustomer(Customer input) {
        return findById(input.getId())
            .map(customer -> {
                if (input.getCode() != null) {
                    validateCodeChange(input.getCode(), input.getId());
                    customer.setCode(input.getCode());
                }
                if (input.getName() != null) {
                    customer.setName(input.getName());
                }
                if (input.getCountry() != null) {
                    customer.setCountry(input.getCountry());
                }
                if (input.getLicense() != null) {
                    customer.setLicense(input.getLicense());
                }
                if (input.getBillingEmail() != null) {
                    customer.setBillingEmail(input.getBillingEmail());
                }
                if (input.getVatId() != null) {
                    customer.setVatId(input.getVatId());
                }
                if (input.getVatRate() != null) {
                    customer.setVatRate(input.getVatRate());
                }
                if (input.getBank() != null) {
                    customer.setBank(input.getBank());
                }
                if (input.getIban() != null) {
                    customer.setIban(input.getIban());
                }
                if (input.getLogo() != null) {
                    customer.setLogo(input.getLogo());
                }
                if (input.getNotes() != null) {
                    customer.setNotes(input.getNotes());
                }
                if (input.getState() != null) {
                    customer.setState(input.getState());
                }
                updateDates(customer);
                return customer;
            })
            .map(customerRepository::save);
    }
}
