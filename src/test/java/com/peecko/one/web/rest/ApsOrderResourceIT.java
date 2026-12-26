package com.peecko.one.web.rest;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.hamcrest.Matchers.hasItem;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.peecko.one.IntegrationTest;
import com.peecko.one.domain.Agency;
import com.peecko.one.domain.ApsOrder;
import com.peecko.one.domain.ApsPlan;
import com.peecko.one.domain.Customer;
import com.peecko.one.domain.enumeration.PlanState;
import com.peecko.one.repository.AgencyRepository;
import com.peecko.one.repository.ApsOrderRepository;
import com.peecko.one.repository.ApsPlanRepository;
import com.peecko.one.repository.CustomerRepository;
import com.peecko.one.service.UserService;
import com.peecko.one.utils.PeriodUtils;
import jakarta.persistence.EntityManager;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import java.util.Random;
import java.util.concurrent.atomic.AtomicLong;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;

/**
 * Integration tests for the {@link ApsOrderResource} REST controller.
 */
@IntegrationTest
@AutoConfigureMockMvc
@WithMockUser
class ApsOrderResourceIT {

    private static final Long DEFAULT_AGENCY_ID = 1L;
    private static final String DEFAULT_COUNTRY = "LU";

    private static final Integer DEFAULT_PERIOD = 202401;
    private static final Integer UPDATED_PERIOD = 202402;

    private static final String DEFAULT_LICENSE = "AAAAAAAAAA";
    private static final String UPDATED_LICENSE = "BBBBBBBBBB";

    private static final Double DEFAULT_UNIT_PRICE = 1D;
    private static final Double UPDATED_UNIT_PRICE = 2D;

    private static final Double DEFAULT_VAT_RATE = 1D;
    private static final Double UPDATED_VAT_RATE = 2D;

    private static final Integer DEFAULT_NUMBER_OF_USERS = 1;
    private static final Integer UPDATED_NUMBER_OF_USERS = 2;

    private static final String DEFAULT_INVOICE_NUMBER = "AAAAAAAAAA";
    private static final String UPDATED_INVOICE_NUMBER = "BBBBBBBBBB";

    private static final String ENTITY_API_URL = "/api/aps-orders";
    private static final String ENTITY_API_URL_ID = ENTITY_API_URL + "/{id}";

    private static Random random = new Random();
    private static AtomicLong longCount = new AtomicLong(random.nextInt() + (2 * Integer.MAX_VALUE));

    @Autowired
    private ApsOrderRepository apsOrderRepository;

    @Autowired
    private ApsPlanRepository apsPlanRepository;

    @Autowired
    private CustomerRepository customerRepository;

    @Autowired
    private AgencyRepository agencyRepository;

    @Autowired
    private EntityManager em;

    @Autowired
    private MockMvc restApsOrderMockMvc;

    private Agency agency;
    private Customer customer;
    private ApsPlan apsPlan;
    private ApsOrder apsOrder;

    /**
     * Create an entity for this test.
     *
     * This is a static method, as tests for other entities might also need it,
     * if they test an entity which requires the current entity.
     */
    public static ApsOrder createEntity(EntityManager em) {
        ApsOrder apsOrder = new ApsOrder()
            .agencyId(DEFAULT_AGENCY_ID)
            .country(DEFAULT_COUNTRY)
            .period(DEFAULT_PERIOD)
            .license(DEFAULT_LICENSE)
            .unitPrice(DEFAULT_UNIT_PRICE)
            .vatRate(DEFAULT_VAT_RATE)
            .numberOfUsers(DEFAULT_NUMBER_OF_USERS)
            .invoiceNumber(DEFAULT_INVOICE_NUMBER);
        return apsOrder;
    }

    /**
     * Create an updated entity for this test.
     *
     * This is a static method, as tests for other entities might also need it,
     * if they test an entity which requires the current entity.
     */
    public static ApsOrder createUpdatedEntity(EntityManager em) {
        ApsOrder apsOrder = new ApsOrder()
            .period(UPDATED_PERIOD)
            .license(UPDATED_LICENSE)
            .unitPrice(UPDATED_UNIT_PRICE)
            .vatRate(UPDATED_VAT_RATE)
            .numberOfUsers(UPDATED_NUMBER_OF_USERS)
            .invoiceNumber(UPDATED_INVOICE_NUMBER);
        return apsOrder;
    }

    @BeforeEach
    public void initTest() {
        agency = AgencyResourceIT.createEntity(em);
        agency.setId(1L);
        agency = agencyRepository.saveAndFlush(agency);

        customer = CustomerResourceIT.createEntity(em);
        customer.setAgency(agency);
        customer = customerRepository.saveAndFlush(customer);

        apsPlan = ApsPlanResourceIT.createEntity(em);
        apsPlan.setCustomer(customer);
        apsPlan.setAgencyId(agency.getId());
        apsPlan.setCountry(customer.getCountry());
        apsPlan.setState(PlanState.ACTIVE);
        apsPlan = apsPlanRepository.saveAndFlush(apsPlan);

        apsOrder = createEntity(em);
        apsOrder.setApsPlan(apsPlan);
        apsOrder.setCustomerId(customer.getId());
    }

    @Test
    @Transactional
    void createApsOrder() throws Exception {
        int databaseSizeBeforeCreate = apsOrderRepository.findAll().size();
        apsOrder.setPeriod(currentPeriod());
        // Create the ApsOrder
        restApsOrderMockMvc
            .perform(post(ENTITY_API_URL).contentType(MediaType.APPLICATION_JSON).content(TestUtil.convertObjectToJsonBytes(apsOrder)))
            .andExpect(status().isCreated());

        // Validate the ApsOrder in the database
        List<ApsOrder> apsOrderList = apsOrderRepository.findAll();
        assertThat(apsOrderList).hasSize(databaseSizeBeforeCreate + 1);
        ApsOrder testApsOrder = apsOrderList.get(apsOrderList.size() - 1);
        assertThat(testApsOrder.getPeriod()).isEqualTo(currentPeriod());
        assertThat(testApsOrder.getLicense()).isEqualTo(DEFAULT_LICENSE);
        assertThat(testApsOrder.getUnitPrice()).isEqualTo(DEFAULT_UNIT_PRICE);
        assertThat(testApsOrder.getVatRate()).isEqualTo(DEFAULT_VAT_RATE);
        assertThat(testApsOrder.getNumberOfUsers()).isEqualTo(DEFAULT_NUMBER_OF_USERS);
        assertThat(testApsOrder.getInvoiceNumber()).isEqualTo(DEFAULT_INVOICE_NUMBER);
    }

    private static Integer currentPeriod() {
        return PeriodUtils.getPeriod(YearMonth.now());
    }

    private void saveOrder(ApsPlan plan, Integer period) {
        ApsOrder order = createEntity(em).period(period);
        order.setApsPlan(plan);
        order.setCustomerId(plan.getCustomer().getId());
        apsOrderRepository.saveAndFlush(order);
    }

    private ResultActions getNextPeriod(Long planId) throws Exception {
        return restApsOrderMockMvc.perform(get(ENTITY_API_URL + "/next-period").param("apsPlanId", planId.toString()));
    }

    private ResultActions postOrder(Long customerId, Long planId, Integer period) throws Exception {
        String json = String.format(
            "{\"customerId\":%d,\"apsPlan\":{\"id\":%d},\"period\":%d,\"license\":\"OTHER\",\"unitPrice\":5,\"vatRate\":17,\"agencyId\":999999}",
            customerId,
            planId,
            period
        );
        return restApsOrderMockMvc.perform(post(ENTITY_API_URL).contentType(MediaType.APPLICATION_JSON).content(json));
    }

    private void expectRejected(ResultActions result, String error) throws Exception {
        result.andExpect(status().isBadRequest()).andExpect(jsonPath("$.message").value("error." + error));
    }

    @Test
    @Transactional
    void createApsOrderIsAssociatedWithTheCustomerAndPlan() throws Exception {
        customer.setVatRate(8D);
        saveOrder(apsPlan, 202512);
        // the request has another VAT rate, license and agency
        postOrder(customer.getId(), apsPlan.getId(), 202601).andExpect(status().isCreated());
        em.flush();
        em.clear();

        List<ApsOrder> orders = apsOrderRepository.getByContract(apsPlan.getContract());
        assertThat(orders).hasSize(2);
        ApsOrder created = orders.stream().filter(order -> order.getPeriod() == 202601).findAny().orElseThrow();
        assertThat(created.getVatRate()).isEqualTo(8D);
        assertThat(created.getApsPlan().getId()).isEqualTo(apsPlan.getId());
        assertThat(created.getCustomerId()).isEqualTo(customer.getId());
        assertThat(created.getAgencyId()).isEqualTo(agency.getId());
        assertThat(created.getCountry()).isEqualTo(apsPlan.getCountry());
        assertThat(created.getLicense()).isEqualTo(apsPlan.getLicense());
        assertThat(created.getNumberOfUsers()).isZero();
        assertThat(created.getUnitPrice()).isEqualTo(5D);
    }

    @Test
    @Transactional
    void createApsOrderValidatesTheCustomerAndPlan() throws Exception {
        Customer other = customerRepository.saveAndFlush(CustomerResourceIT.createEntity(em).code("OTHER").agency(agency));

        saveOrder(apsPlan, 202512);

        expectRejected(postOrder(null, apsPlan.getId(), 202601), "customerrequired");
        expectRejected(postOrder(customer.getId(), null, 202601), "plannotfound");
        expectRejected(postOrder(customer.getId(), Long.MAX_VALUE, 202601), "plannotfound");
        expectRejected(postOrder(other.getId(), apsPlan.getId(), 202601), "plancustomermismatch");
        expectRejected(postOrder(customer.getId(), apsPlan.getId(), 202613), "periodnotnext");

        apsPlan.setAgencyId(agency.getId() + 1);
        expectRejected(postOrder(customer.getId(), apsPlan.getId(), 202601), "plannotfound");
        apsPlan.setAgencyId(agency.getId());

        apsPlan.setState(PlanState.CLOSED);
        expectRejected(postOrder(customer.getId(), apsPlan.getId(), 202601), "plannotactive");
        apsPlan.setState(PlanState.ACTIVE);

        postOrder(customer.getId(), apsPlan.getId(), 202601).andExpect(status().isCreated());
        expectRejected(postOrder(customer.getId(), apsPlan.getId(), 202601), "periodnotnext");
        expectRejected(postOrder(customer.getId(), apsPlan.getId(), 202603), "periodnotnext");
        postOrder(customer.getId(), apsPlan.getId(), 202602).andExpect(status().isCreated());
    }

    @Test
    @Transactional
    void nextPeriodFollowsTheLastOrderOfThePlan() throws Exception {
        ApsPlan otherPlan = ApsPlanResourceIT.createEntity(em).contract("OTHER202601").customer(customer);
        otherPlan.setAgencyId(agency.getId());
        otherPlan.setCountry(customer.getCountry());
        otherPlan = apsPlanRepository.saveAndFlush(otherPlan);
        saveOrder(otherPlan, 203005);

        getNextPeriod(apsPlan.getId()).andExpect(status().isOk()).andExpect(content().string(currentPeriod().toString()));

        saveOrder(apsPlan, 202612);
        saveOrder(apsPlan, 202608);
        getNextPeriod(apsPlan.getId()).andExpect(content().string("202701"));

        saveOrder(apsPlan, 202708);
        getNextPeriod(apsPlan.getId()).andExpect(content().string("202709"));

        expectRejected(getNextPeriod(Long.MAX_VALUE), "plannotfound");
        apsPlan.setAgencyId(agency.getId() + 1);
        expectRejected(getNextPeriod(apsPlan.getId()), "plannotfound");
    }

    @Test
    @Transactional
    void batchReusesOrdersCreatedIndividually() throws Exception {
        apsPlan.setStarts(LocalDate.of(2025, 1, 1));
        apsPlan.setEnds(null);
        apsPlanRepository.saveAndFlush(apsPlan);
        saveOrder(apsPlan, 202512);
        postOrder(customer.getId(), apsPlan.getId(), 202601).andExpect(status().isCreated());

        for (String period : List.of("202601", "202602")) {
            restApsOrderMockMvc
                .perform(get(ENTITY_API_URL + "/batch/orders").param("period", period).param("contract", apsPlan.getContract()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1));
        }

        assertThat(apsOrderRepository.getByContract(apsPlan.getContract()))
            .extracting(ApsOrder::getPeriod)
            .containsExactlyInAnyOrder(202512, 202601, 202602);
    }

    private ApsPlan savePlan(String contract, Customer planCustomer) {
        ApsPlan plan = ApsPlanResourceIT.createEntity(em).contract(contract).customer(planCustomer);
        plan.setAgencyId(planCustomer.getAgency().getId());
        plan.setCountry(planCustomer.getCountry());
        plan.setState(PlanState.ACTIVE);
        plan.setStarts(LocalDate.of(2025, 1, 1));
        plan.setEnds(null);
        return apsPlanRepository.saveAndFlush(plan);
    }

    private ResultActions batchOrders(String period, Long customerId, String contract) throws Exception {
        return restApsOrderMockMvc.perform(
            get(ENTITY_API_URL + "/batch/orders")
                .param("period", period)
                .param("customerId", customerId == null ? "" : customerId.toString())
                .param("contract", contract)
        );
    }

    private void expectContracts(ResultActions result, String... contracts) throws Exception {
        result.andExpect(status().isOk()).andExpect(jsonPath("$[*].contract").value(containsInAnyOrder(contracts)));
    }

    @Test
    @Transactional
    void batchOrdersOnlyForTheSelectedCustomerAndContract() throws Exception {
        apsPlan.setState(PlanState.CLOSED);
        apsPlanRepository.saveAndFlush(apsPlan);
        Customer other = customerRepository.saveAndFlush(CustomerResourceIT.createEntity(em).code("OTHER").agency(agency));
        savePlan("BATCH-A1", customer);
        savePlan("BATCH-A2", customer);
        savePlan("BATCH-B1", other);
        ApsPlan foreign = savePlan("BATCH-X1", customer);
        foreign.setAgencyId(agency.getId() + 1);
        apsPlanRepository.saveAndFlush(foreign);

        expectContracts(batchOrders("202601", customer.getId(), "BATCH-A2"), "BATCH-A2");
        assertThat(apsOrderRepository.getByContract("BATCH-A1")).isEmpty();
        expectContracts(batchOrders("202601", customer.getId(), "BATCH-B1"));
        expectContracts(batchOrders("202601", null, "BATCH-X1"));
        expectContracts(batchOrders("202601", customer.getId(), ""), "BATCH-A1", "BATCH-A2");
        assertThat(apsOrderRepository.getByContract("BATCH-B1")).isEmpty();
        expectContracts(batchOrders("202601", null, "BATCH-B1"), "BATCH-B1");
        batchOrders("202601", null, "").andExpect(status().isOk()).andExpect(jsonPath("$[*].contract").value(hasItem("BATCH-B1")));

        assertThat(apsOrderRepository.getByContract("BATCH-A2")).hasSize(1);
        assertThat(apsOrderRepository.getByContract("BATCH-X1")).isEmpty();
    }

    @Test
    @Transactional
    void batchRequiresAValidPeriod() throws Exception {
        for (String batch : List.of("/batch/orders", "/batch/invoices")) {
            restApsOrderMockMvc.perform(get(ENTITY_API_URL + batch)).andExpect(status().isBadRequest());
            for (String period : List.of("", "2026", "202600", "202613", "2026011")) {
                restApsOrderMockMvc.perform(get(ENTITY_API_URL + batch).param("period", period)).andExpect(status().isBadRequest());
            }
        }
    }

    @Test
    @Transactional
    void emailsCannotBeSentInBatch() throws Exception {
        restApsOrderMockMvc.perform(get(ENTITY_API_URL + "/batch/emails").param("period", "202601")).andExpect(status().is4xxClientError());
    }

    @Test
    @Transactional
    void customerAndPlanOfAnExistingApsOrderCannotBeChanged() throws Exception {
        apsOrderRepository.saveAndFlush(apsOrder);
        Customer otherCustomer = customerRepository.saveAndFlush(CustomerResourceIT.createEntity(em).code("OTHER").agency(agency));
        ApsPlan otherPlan = ApsPlanResourceIT.createEntity(em).contract("OTHER202601").customer(otherCustomer);
        otherPlan.setAgencyId(agency.getId());
        otherPlan.setCountry(otherCustomer.getCountry());
        otherPlan = apsPlanRepository.saveAndFlush(otherPlan);
        String json = String.format(
            "{\"id\":%d,\"customerId\":%d,\"apsPlan\":{\"id\":%d},\"period\":202401,\"license\":\"X\",\"unitPrice\":5,\"vatRate\":17}",
            apsOrder.getId(),
            otherCustomer.getId(),
            otherPlan.getId()
        );

        restApsOrderMockMvc
            .perform(put(ENTITY_API_URL_ID, apsOrder.getId()).contentType(MediaType.APPLICATION_JSON).content(json))
            .andExpect(status().isOk());
        restApsOrderMockMvc
            .perform(patch(ENTITY_API_URL_ID, apsOrder.getId()).contentType("application/merge-patch+json").content(json))
            .andExpect(status().isOk());
        em.flush();
        em.clear();

        ApsOrder saved = apsOrderRepository.getByContract(apsPlan.getContract()).get(0);
        assertThat(saved.getCustomerId()).isEqualTo(customer.getId());
        assertThat(saved.getApsPlan().getId()).isEqualTo(apsPlan.getId());
        assertThat(saved.getUnitPrice()).isEqualTo(5D);
    }

    @Test
    @Transactional
    void createApsOrderWithExistingId() throws Exception {
        // Create the ApsOrder with an existing ID
        apsOrder.setId(1L);

        int databaseSizeBeforeCreate = apsOrderRepository.findAll().size();

        // An entity with an existing ID cannot be created, so this API call must fail
        restApsOrderMockMvc
            .perform(post(ENTITY_API_URL).contentType(MediaType.APPLICATION_JSON).content(TestUtil.convertObjectToJsonBytes(apsOrder)))
            .andExpect(status().isBadRequest());

        // Validate the ApsOrder in the database
        List<ApsOrder> apsOrderList = apsOrderRepository.findAll();
        assertThat(apsOrderList).hasSize(databaseSizeBeforeCreate);
    }

    @Test
    @Transactional
    void checkPeriodIsRequired() throws Exception {
        int databaseSizeBeforeTest = apsOrderRepository.findAll().size();
        // set the field null
        apsOrder.setPeriod(null);

        // Create the ApsOrder, which fails.

        restApsOrderMockMvc
            .perform(post(ENTITY_API_URL).contentType(MediaType.APPLICATION_JSON).content(TestUtil.convertObjectToJsonBytes(apsOrder)))
            .andExpect(status().isBadRequest());

        List<ApsOrder> apsOrderList = apsOrderRepository.findAll();
        assertThat(apsOrderList).hasSize(databaseSizeBeforeTest);
    }

    @Test
    @Transactional
    void checkLicenseIsRequired() throws Exception {
        int databaseSizeBeforeTest = apsOrderRepository.findAll().size();
        // set the field null
        apsOrder.setLicense(null);

        // Create the ApsOrder, which fails.

        restApsOrderMockMvc
            .perform(post(ENTITY_API_URL).contentType(MediaType.APPLICATION_JSON).content(TestUtil.convertObjectToJsonBytes(apsOrder)))
            .andExpect(status().isBadRequest());

        List<ApsOrder> apsOrderList = apsOrderRepository.findAll();
        assertThat(apsOrderList).hasSize(databaseSizeBeforeTest);
    }

    @Test
    @Transactional
    void checkUnitPriceIsRequired() throws Exception {
        int databaseSizeBeforeTest = apsOrderRepository.findAll().size();
        // set the field null
        apsOrder.setUnitPrice(null);

        // Create the ApsOrder, which fails.

        restApsOrderMockMvc
            .perform(post(ENTITY_API_URL).contentType(MediaType.APPLICATION_JSON).content(TestUtil.convertObjectToJsonBytes(apsOrder)))
            .andExpect(status().isBadRequest());

        List<ApsOrder> apsOrderList = apsOrderRepository.findAll();
        assertThat(apsOrderList).hasSize(databaseSizeBeforeTest);
    }

    @Test
    @Transactional
    void checkVatRateIsRequired() throws Exception {
        int databaseSizeBeforeTest = apsOrderRepository.findAll().size();
        // set the field null
        apsOrder.setVatRate(null);

        // Create the ApsOrder, which fails.

        restApsOrderMockMvc
            .perform(post(ENTITY_API_URL).contentType(MediaType.APPLICATION_JSON).content(TestUtil.convertObjectToJsonBytes(apsOrder)))
            .andExpect(status().isBadRequest());

        List<ApsOrder> apsOrderList = apsOrderRepository.findAll();
        assertThat(apsOrderList).hasSize(databaseSizeBeforeTest);
    }

    @Test
    @Transactional
    void getApsOrdersOfAPlanWithTheInvoiceDelivery() throws Exception {
        apsOrder.setInvoiceSent(true);
        apsOrder.setInvoiceSentAt(Instant.parse("2024-02-01T10:00:00Z"));
        apsOrderRepository.saveAndFlush(apsOrder);
        ApsPlan otherPlan = ApsPlanResourceIT.createEntity(em).contract("OTHER202601").customer(customer);
        otherPlan.setAgencyId(agency.getId());
        otherPlan.setCountry(customer.getCountry());
        saveOrder(apsPlanRepository.saveAndFlush(otherPlan), DEFAULT_PERIOD);

        restApsOrderMockMvc
            .perform(get(ENTITY_API_URL + "/info").param("apsPlanId", apsPlan.getId().toString()))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(1))
            .andExpect(jsonPath("$[0].id").value(apsOrder.getId()))
            .andExpect(jsonPath("$[0].invoiceSent").value(true))
            .andExpect(jsonPath("$[0].invoiceSentAt").value("2024-02-01T10:00:00Z"));
    }

    @Test
    @Transactional
    void getAllApsOrders() throws Exception {
        // Initialize the database
        apsOrderRepository.saveAndFlush(apsOrder);

        // Get all the apsOrderList
        restApsOrderMockMvc
            .perform(get(ENTITY_API_URL + "/info"))
            .andExpect(status().isOk())
            .andExpect(content().contentType(MediaType.APPLICATION_JSON_VALUE))
            .andExpect(jsonPath("$.[*].id").value(hasItem(apsOrder.getId().intValue())))
            .andExpect(jsonPath("$.[*].period").value(hasItem(DEFAULT_PERIOD)))
            .andExpect(jsonPath("$.[*].license").value(hasItem(DEFAULT_LICENSE)))
            .andExpect(jsonPath("$.[*].unitPrice").value(hasItem(DEFAULT_UNIT_PRICE.doubleValue())))
            .andExpect(jsonPath("$.[*].vatRate").value(hasItem(DEFAULT_VAT_RATE.doubleValue())))
            .andExpect(jsonPath("$.[*].numberOfUsers").value(hasItem(DEFAULT_NUMBER_OF_USERS)))
            .andExpect(jsonPath("$.[*].invoiceNumber").value(hasItem(DEFAULT_INVOICE_NUMBER)));
    }

    @Test
    @Transactional
    void getApsOrder() throws Exception {
        // Initialize the database
        apsOrderRepository.saveAndFlush(apsOrder);

        // Get the apsOrder
        restApsOrderMockMvc
            .perform(get(ENTITY_API_URL_ID, apsOrder.getId()))
            .andExpect(status().isOk())
            .andExpect(content().contentType(MediaType.APPLICATION_JSON_VALUE))
            .andExpect(jsonPath("$.id").value(apsOrder.getId().intValue()))
            .andExpect(jsonPath("$.period").value(DEFAULT_PERIOD))
            .andExpect(jsonPath("$.license").value(DEFAULT_LICENSE))
            .andExpect(jsonPath("$.unitPrice").value(DEFAULT_UNIT_PRICE.doubleValue()))
            .andExpect(jsonPath("$.vatRate").value(DEFAULT_VAT_RATE.doubleValue()))
            .andExpect(jsonPath("$.numberOfUsers").value(DEFAULT_NUMBER_OF_USERS))
            .andExpect(jsonPath("$.invoiceNumber").value(DEFAULT_INVOICE_NUMBER));
    }

    @Test
    @Transactional
    void getNonExistingApsOrder() throws Exception {
        // Get the apsOrder
        restApsOrderMockMvc.perform(get(ENTITY_API_URL_ID, Long.MAX_VALUE)).andExpect(status().isNotFound());
    }

    @Test
    @Transactional
    void putExistingApsOrder() throws Exception {
        // Initialize the database
        apsOrderRepository.saveAndFlush(apsOrder);

        int databaseSizeBeforeUpdate = apsOrderRepository.findAll().size();

        // Update the apsOrder
        ApsOrder updatedApsOrder = apsOrderRepository.findById(apsOrder.getId()).orElseThrow();
        // Disconnect from session so that the updates on updatedApsOrder are not directly saved in db
        em.detach(updatedApsOrder);
        updatedApsOrder.period(UPDATED_PERIOD).license(UPDATED_LICENSE).unitPrice(UPDATED_UNIT_PRICE).vatRate(UPDATED_VAT_RATE);

        restApsOrderMockMvc
            .perform(
                put(ENTITY_API_URL_ID, updatedApsOrder.getId())
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(TestUtil.convertObjectToJsonBytes(updatedApsOrder))
            )
            .andExpect(status().isOk());

        // Validate the ApsOrder in the database
        List<ApsOrder> apsOrderList = apsOrderRepository.findAll();
        assertThat(apsOrderList).hasSize(databaseSizeBeforeUpdate);
        ApsOrder testApsOrder = apsOrderList.get(apsOrderList.size() - 1);
        assertThat(testApsOrder.getPeriod()).isEqualTo(DEFAULT_PERIOD); // immutable
        assertThat(testApsOrder.getLicense()).isEqualTo(UPDATED_LICENSE);
        assertThat(testApsOrder.getUnitPrice()).isEqualTo(UPDATED_UNIT_PRICE);
        assertThat(testApsOrder.getVatRate()).isEqualTo(DEFAULT_VAT_RATE); // immutable
    }

    @Test
    @Transactional
    void putNonExistingApsOrder() throws Exception {
        int databaseSizeBeforeUpdate = apsOrderRepository.findAll().size();
        apsOrder.setId(longCount.incrementAndGet());

        // If the entity doesn't have an ID, it will throw BadRequestAlertException
        restApsOrderMockMvc
            .perform(
                put(ENTITY_API_URL_ID, apsOrder.getId())
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(TestUtil.convertObjectToJsonBytes(apsOrder))
            )
            .andExpect(status().isBadRequest());

        // Validate the ApsOrder in the database
        List<ApsOrder> apsOrderList = apsOrderRepository.findAll();
        assertThat(apsOrderList).hasSize(databaseSizeBeforeUpdate);
    }

    @Test
    @Transactional
    void putWithIdMismatchApsOrder() throws Exception {
        int databaseSizeBeforeUpdate = apsOrderRepository.findAll().size();
        apsOrder.setId(longCount.incrementAndGet());

        // If url ID doesn't match entity ID, it will throw BadRequestAlertException
        restApsOrderMockMvc
            .perform(
                put(ENTITY_API_URL_ID, longCount.incrementAndGet())
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(TestUtil.convertObjectToJsonBytes(apsOrder))
            )
            .andExpect(status().isBadRequest());

        // Validate the ApsOrder in the database
        List<ApsOrder> apsOrderList = apsOrderRepository.findAll();
        assertThat(apsOrderList).hasSize(databaseSizeBeforeUpdate);
    }

    @Test
    @Transactional
    void putWithMissingIdPathParamApsOrder() throws Exception {
        int databaseSizeBeforeUpdate = apsOrderRepository.findAll().size();
        apsOrder.setId(longCount.incrementAndGet());

        // If url ID doesn't match entity ID, it will throw BadRequestAlertException
        restApsOrderMockMvc
            .perform(put(ENTITY_API_URL).contentType(MediaType.APPLICATION_JSON).content(TestUtil.convertObjectToJsonBytes(apsOrder)))
            .andExpect(status().isMethodNotAllowed());

        // Validate the ApsOrder in the database
        List<ApsOrder> apsOrderList = apsOrderRepository.findAll();
        assertThat(apsOrderList).hasSize(databaseSizeBeforeUpdate);
    }

    @Test
    @Transactional
    void partialUpdateApsOrderWithPatch() throws Exception {
        // Initialize the database
        apsOrderRepository.saveAndFlush(apsOrder);

        int databaseSizeBeforeUpdate = apsOrderRepository.findAll().size();

        // Update the apsOrder using partial update
        ApsOrder partialUpdatedApsOrder = new ApsOrder();
        partialUpdatedApsOrder.setId(apsOrder.getId());

        partialUpdatedApsOrder
            .period(UPDATED_PERIOD)
            .license(UPDATED_LICENSE)
            .unitPrice(UPDATED_UNIT_PRICE)
            .vatRate(UPDATED_VAT_RATE)
            .numberOfUsers(UPDATED_NUMBER_OF_USERS);

        restApsOrderMockMvc
            .perform(
                patch(ENTITY_API_URL_ID, partialUpdatedApsOrder.getId())
                    .contentType("application/merge-patch+json")
                    .content(TestUtil.convertObjectToJsonBytes(partialUpdatedApsOrder))
            )
            .andExpect(status().isOk());

        // Validate the ApsOrder in the database
        List<ApsOrder> apsOrderList = apsOrderRepository.findAll();
        assertThat(apsOrderList).hasSize(databaseSizeBeforeUpdate);
        ApsOrder testApsOrder = apsOrderList.get(apsOrderList.size() - 1);

        assertThat(testApsOrder.getPeriod()).isEqualTo(DEFAULT_PERIOD); // immutable
        assertThat(testApsOrder.getLicense()).isEqualTo(UPDATED_LICENSE);
        assertThat(testApsOrder.getUnitPrice()).isEqualTo(UPDATED_UNIT_PRICE);
        assertThat(testApsOrder.getVatRate()).isEqualTo(DEFAULT_VAT_RATE); // immutable

        assertThat(testApsOrder.getNumberOfUsers()).isEqualTo(DEFAULT_NUMBER_OF_USERS);
        assertThat(testApsOrder.getInvoiceNumber()).isEqualTo(DEFAULT_INVOICE_NUMBER);
    }

    @Test
    @Transactional
    void patchNonExistingApsOrder() throws Exception {
        int databaseSizeBeforeUpdate = apsOrderRepository.findAll().size();
        apsOrder.setId(longCount.incrementAndGet());

        // If the entity doesn't have an ID, it will throw BadRequestAlertException
        restApsOrderMockMvc
            .perform(
                patch(ENTITY_API_URL_ID, apsOrder.getId())
                    .contentType("application/merge-patch+json")
                    .content(TestUtil.convertObjectToJsonBytes(apsOrder))
            )
            .andExpect(status().isBadRequest());

        // Validate the ApsOrder in the database
        List<ApsOrder> apsOrderList = apsOrderRepository.findAll();
        assertThat(apsOrderList).hasSize(databaseSizeBeforeUpdate);
    }

    @Test
    @Transactional
    void patchWithIdMismatchApsOrder() throws Exception {
        int databaseSizeBeforeUpdate = apsOrderRepository.findAll().size();
        apsOrder.setId(longCount.incrementAndGet());

        // If url ID doesn't match entity ID, it will throw BadRequestAlertException
        restApsOrderMockMvc
            .perform(
                patch(ENTITY_API_URL_ID, longCount.incrementAndGet())
                    .contentType("application/merge-patch+json")
                    .content(TestUtil.convertObjectToJsonBytes(apsOrder))
            )
            .andExpect(status().isBadRequest());

        // Validate the ApsOrder in the database
        List<ApsOrder> apsOrderList = apsOrderRepository.findAll();
        assertThat(apsOrderList).hasSize(databaseSizeBeforeUpdate);
    }

    @Test
    @Transactional
    void patchWithMissingIdPathParamApsOrder() throws Exception {
        int databaseSizeBeforeUpdate = apsOrderRepository.findAll().size();
        apsOrder.setId(longCount.incrementAndGet());

        // If url ID doesn't match entity ID, it will throw BadRequestAlertException
        restApsOrderMockMvc
            .perform(patch(ENTITY_API_URL).contentType("application/merge-patch+json").content(TestUtil.convertObjectToJsonBytes(apsOrder)))
            .andExpect(status().isMethodNotAllowed());

        // Validate the ApsOrder in the database
        List<ApsOrder> apsOrderList = apsOrderRepository.findAll();
        assertThat(apsOrderList).hasSize(databaseSizeBeforeUpdate);
    }

    @Test
    @Transactional
    void deleteApsOrder() throws Exception {
        // Initialize the database
        apsOrderRepository.saveAndFlush(apsOrder);

        int databaseSizeBeforeDelete = apsOrderRepository.findAll().size();

        // Delete the apsOrder
        restApsOrderMockMvc
            .perform(delete(ENTITY_API_URL_ID, apsOrder.getId()).accept(MediaType.APPLICATION_JSON))
            .andExpect(status().isNoContent());

        // Validate the database contains one less item
        List<ApsOrder> apsOrderList = apsOrderRepository.findAll();
        assertThat(apsOrderList).hasSize(databaseSizeBeforeDelete - 1);
    }
}
