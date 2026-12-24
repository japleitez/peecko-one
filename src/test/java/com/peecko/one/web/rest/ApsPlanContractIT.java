package com.peecko.one.web.rest;

import static org.assertj.core.api.Assertions.assertThat;

import com.peecko.one.IntegrationTest;
import com.peecko.one.domain.Agency;
import com.peecko.one.domain.ApsPlan;
import com.peecko.one.domain.Customer;
import com.peecko.one.domain.enumeration.PlanState;
import com.peecko.one.domain.enumeration.PricingType;
import com.peecko.one.repository.AgencyRepository;
import com.peecko.one.repository.ApsPlanRepository;
import com.peecko.one.repository.CustomerRepository;
import com.peecko.one.service.ApsPlanService;
import java.time.LocalDate;
import java.time.Year;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.stream.IntStream;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

/**
 * Integration tests for {@link ApsPlanService}. They commit their data, because concurrent transactions must see it.
 */
@IntegrationTest
class ApsPlanContractIT {

    private static final int THREADS = 8;

    @Autowired
    private ApsPlanService apsPlanService;

    @Autowired
    private ApsPlanRepository apsPlanRepository;

    @Autowired
    private CustomerRepository customerRepository;

    @Autowired
    private AgencyRepository agencyRepository;

    private Agency agency;
    private Customer customer;
    private final List<ApsPlan> created = new ArrayList<>();

    @BeforeEach
    void init() {
        agency = agencyRepository.save(AgencyResourceIT.createEntity(null));
        customer = customerRepository.save(CustomerResourceIT.createEntity(null).code("CONCURRENT").agency(agency));
    }

    @AfterEach
    void cleanup() {
        apsPlanRepository.deleteAll(created);
        customerRepository.delete(customer);
        agencyRepository.delete(agency);
    }

    @Test
    void concurrentCreationsGetConsecutiveContracts() throws Exception {
        ExecutorService executor = Executors.newFixedThreadPool(THREADS);
        CountDownLatch start = new CountDownLatch(1);
        try {
            List<Future<ApsPlan>> futures = IntStream
                .range(0, THREADS)
                .mapToObj(i ->
                    executor.submit(() -> {
                        start.await();
                        return apsPlanService.create(newPlan());
                    })
                )
                .toList();
            start.countDown();
            for (Future<ApsPlan> future : futures) {
                created.add(future.get(30, TimeUnit.SECONDS));
            }
        } finally {
            executor.shutdownNow();
        }

        String prefix = "CONCURRENT" + Year.now();
        assertThat(created)
            .extracting(ApsPlan::getContract)
            .containsExactlyInAnyOrderElementsOf(
                IntStream.rangeClosed(1, THREADS).mapToObj(i -> prefix + String.format("%02d", i)).toList()
            );
    }

    @Test
    void savingAPlanNeverChangesItsContract() {
        ApsPlan plan = apsPlanService.create(newPlan());
        created.add(plan);
        String contract = plan.getContract();

        apsPlanRepository.saveAndFlush(plan.contract("CHANGED").notes("changed"));

        // a query, unlike findById, reads the database instead of the second-level cache
        assertThat(apsPlanRepository.findContractsByPrefix("CONCURRENT" + Year.now())).containsExactly(contract);
    }

    private ApsPlan newPlan() {
        return new ApsPlan()
            .pricing(PricingType.FIXED)
            .state(PlanState.TRIAL)
            .license("LICENSE")
            .starts(LocalDate.now())
            .unitPrice(1D)
            .customer(customer);
    }
}
