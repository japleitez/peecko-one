package com.peecko.one.web.rest;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasItem;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.peecko.one.IntegrationTest;
import com.peecko.one.domain.*;
import com.peecko.one.domain.enumeration.CustomerState;
import com.peecko.one.domain.enumeration.PlanState;
import com.peecko.one.domain.enumeration.PricingType;
import com.peecko.one.repository.*;
import jakarta.persistence.EntityManager;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Random;
import java.util.concurrent.atomic.AtomicLong;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;

/**
 * Integration tests for the {@link InvoiceResource} REST controller.
 */
@IntegrationTest
@AutoConfigureMockMvc
@WithMockUser
class InvoiceResourceIT {

    private static final String DEFAULT_NUMBER = "AAAAAAAAAA";
    private static final String UPDATED_NUMBER = "BBBBBBBBBB";

    private static final Instant DEFAULT_ISSUED = Instant.ofEpochMilli(0L);
    private static final Instant UPDATED_ISSUED = Instant.now().truncatedTo(ChronoUnit.MILLIS);

    private static final LocalDate DEFAULT_DUE_DATE = LocalDate.ofEpochDay(0L);
    private static final LocalDate UPDATED_DUE_DATE = LocalDate.now(ZoneId.systemDefault());

    private static final LocalDate DEFAULT_SALE_DATE = LocalDate.ofEpochDay(0L);
    private static final LocalDate UPDATED_SALE_DATE = LocalDate.now(ZoneId.systemDefault());

    private static final Double DEFAULT_SUBTOTAL = 1D;
    private static final Double UPDATED_SUBTOTAL = 2D;

    private static final Double DEFAULT_VAT = 1D;
    private static final Double UPDATED_VAT = 2D;

    private static final Double DEFAULT_TOTAL = 1D;
    private static final Double UPDATED_TOTAL = 2D;

    private static final Double DEFAULT_PAID = 1D;
    private static final Double UPDATED_PAID = 2D;

    private static final LocalDate DEFAULT_PAID_DATE = LocalDate.ofEpochDay(0L);
    private static final LocalDate UPDATED_PAID_DATE = LocalDate.now(ZoneId.systemDefault());

    private static final Double DEFAULT_DIFF = 1D;
    private static final Double UPDATED_DIFF = 2D;

    private static final String DEFAULT_NOTES = "AAAAAAAAAA";
    private static final String UPDATED_NOTES = "BBBBBBBBBB";

    private static final String ENTITY_API_URL = "/api/invoices";
    private static final String ENTITY_API_URL_ID = ENTITY_API_URL + "/{id}";

    private static Random random = new Random();
    private static AtomicLong longCount = new AtomicLong(random.nextInt() + (2 * Integer.MAX_VALUE));

    @Autowired
    private InvoiceRepository invoiceRepository;

    @Autowired
    private AgencyRepository agencyRepository;

    @Autowired
    private CustomerRepository customerRepository;

    @Autowired
    private ApsPlanRepository apsPlanRepository;

    @Autowired
    private ApsOrderRepository apsOrderRepository;

    @Autowired
    private EntityManager em;

    @Autowired
    private MockMvc restInvoiceMockMvc;

    private Invoice invoice;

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
    public static Invoice createEntity(EntityManager em) {
        Invoice invoice = new Invoice()
            .number(DEFAULT_NUMBER)
            .issued(DEFAULT_ISSUED)
            .dueDate(DEFAULT_DUE_DATE)
            .saleDate(DEFAULT_SALE_DATE)
            .subtotal(DEFAULT_SUBTOTAL)
            .vat(DEFAULT_VAT)
            .total(DEFAULT_TOTAL)
            .paid(DEFAULT_PAID)
            .paidDate(DEFAULT_PAID_DATE)
            .diff(DEFAULT_DIFF)
            .notes(DEFAULT_NOTES);
        return invoice;
    }

    /**
     * Create an updated entity for this test.
     *
     * This is a static method, as tests for other entities might also need it,
     * if they test an entity which requires the current entity.
     */
    public static Invoice createUpdatedEntity(EntityManager em) {
        Invoice invoice = new Invoice()
            .number(UPDATED_NUMBER)
            .issued(UPDATED_ISSUED)
            .dueDate(UPDATED_DUE_DATE)
            .saleDate(UPDATED_SALE_DATE)
            .subtotal(UPDATED_SUBTOTAL)
            .vat(UPDATED_VAT)
            .total(UPDATED_TOTAL)
            .paid(UPDATED_PAID)
            .paidDate(UPDATED_PAID_DATE)
            .diff(UPDATED_DIFF)
            .notes(UPDATED_NOTES);
        return invoice;
    }

    @BeforeEach
    public void initTest() {
        agency = AgencyResourceIT.createEntity(em);
        agency.setId(1L);
        agencyRepository.saveAndFlush(agency);

        customer = CustomerResourceIT.createEntity(em);
        customer.setAgency(agency);
        customerRepository.saveAndFlush(customer);

        apsPlan = ApsPlanResourceIT.createEntity(em);
        apsPlan.setCustomer(customer);
        apsPlan.setAgencyId(agency.getId());
        apsPlan.setCountry(customer.getCountry());
        apsPlan.setState(PlanState.ACTIVE);
        apsPlanRepository.saveAndFlush(apsPlan);

        apsOrder = ApsOrderResourceIT.createEntity(em);
        apsOrder.setApsPlan(apsPlan);
        apsOrder.setCustomerId(customer.getId());
        apsOrderRepository.saveAndFlush(apsOrder);

        invoice = createEntity(em);
        invoice.setAgencyId(agency.getId());
        invoice.setCustomerId(customer.getId());
        invoice.setApsPlanId(apsPlan.getId());
        invoice.setPeriod(apsOrder.getPeriod());
        invoice.setCountry(apsOrder.getCountry());
        invoice.setVatRate(apsOrder.getVatRate());
        invoice.setApsOrder(apsOrder);
    }

    @Test
    @Transactional
    void createInvoice() throws Exception {
        int databaseSizeBeforeCreate = invoiceRepository.findAll().size();
        // Create the Invoice
        restInvoiceMockMvc
            .perform(post(ENTITY_API_URL).contentType(MediaType.APPLICATION_JSON).content(TestUtil.convertObjectToJsonBytes(invoice)))
            .andExpect(status().isCreated());

        // Validate the Invoice in the database
        List<Invoice> invoiceList = invoiceRepository.findAll();
        assertThat(invoiceList).hasSize(databaseSizeBeforeCreate + 1);
        Invoice testInvoice = invoiceList.get(invoiceList.size() - 1);
        assertThat(testInvoice.getNumber()).isEqualTo(DEFAULT_NUMBER);
        assertThat(testInvoice.getIssued()).isEqualTo(DEFAULT_ISSUED);
        assertThat(testInvoice.getDueDate()).isEqualTo(DEFAULT_DUE_DATE);
        assertThat(testInvoice.getSaleDate()).isEqualTo(DEFAULT_SALE_DATE);
        assertThat(testInvoice.getSubtotal()).isEqualTo(DEFAULT_SUBTOTAL);
        assertThat(testInvoice.getVat()).isEqualTo(DEFAULT_VAT);
        assertThat(testInvoice.getTotal()).isEqualTo(DEFAULT_TOTAL);
        assertThat(testInvoice.getPaid()).isEqualTo(DEFAULT_PAID);
        assertThat(testInvoice.getPaidDate()).isEqualTo(DEFAULT_PAID_DATE);
        // diff is always total - paid
        assertThat(testInvoice.getDiff()).isEqualTo(DEFAULT_TOTAL - DEFAULT_PAID);
        assertThat(testInvoice.getNotes()).isEqualTo(DEFAULT_NOTES);
    }

    private ResultActions postInvoice(String number, Long apsOrderId) throws Exception {
        String json = String.format(
            "{\"number\":\"%s\",\"issued\":\"2026-01-10T10:00:00Z\",\"dueDate\":\"2026-02-14\",\"saleDate\":\"2026-01-10\"," +
            "\"subtotal\":100,\"vat\":0,\"total\":100,\"paid\":0,\"diff\":0,\"customerId\":999999,\"agencyId\":999999," +
            "\"apsOrder\":{\"id\":%d}}",
            number,
            apsOrderId
        );
        return restInvoiceMockMvc.perform(post(ENTITY_API_URL).contentType(MediaType.APPLICATION_JSON).content(json));
    }

    @Test
    @Transactional
    void createInvoiceTakesRelationshipsFromTheOrder() throws Exception {
        postInvoice("IND-1", apsOrder.getId()).andExpect(status().isCreated());
        em.flush();
        em.clear();

        Invoice created = invoiceRepository.findByApsOrderId(apsOrder.getId()).orElseThrow();
        assertThat(created.getAgencyId()).isEqualTo(agency.getId());
        assertThat(created.getCustomerId()).isEqualTo(customer.getId());
        assertThat(created.getCustomerVatId()).isEqualTo(customer.getVatId());
        assertThat(created.getApsPlanId()).isEqualTo(apsPlan.getId());
        assertThat(created.getPeriod()).isEqualTo(apsOrder.getPeriod());
        assertThat(created.getCountry()).isEqualTo(apsOrder.getCountry());
        assertThat(created.getVatRate()).isEqualTo(customer.getVatRate());
        assertThat(created.getDiff()).isEqualTo(100D);
        assertThat(apsOrderRepository.findById(apsOrder.getId()).orElseThrow().getInvoiceNumber()).isEqualTo("IND-1");
    }

    @Test
    @Transactional
    void createInvoiceIsRejectedWhenTheOrderCannotBeInvoiced() throws Exception {
        postInvoice("IND-1", Long.MAX_VALUE)
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.message").value("error.ordernotfound"));
        postInvoice("IND-1", null).andExpect(status().isBadRequest()).andExpect(jsonPath("$.message").value("error.ordernotfound"));

        apsOrder.setAgencyId(agency.getId() + 1);
        postInvoice("IND-1", apsOrder.getId())
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.message").value("error.ordernotfound"));
        apsOrder.setAgencyId(agency.getId());

        apsPlan.setState(PlanState.CLOSED);
        postInvoice("IND-1", apsOrder.getId())
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.message").value("error.plannotactive"));
        apsPlan.setState(PlanState.ACTIVE);

        postInvoice("IND-1", apsOrder.getId()).andExpect(status().isCreated());
        postInvoice("IND-2", apsOrder.getId())
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.message").value("error.orderinvoiced"));
    }

    @Test
    @Transactional
    void createInvoiceWithNumberInUse() throws Exception {
        ApsOrder other = ApsOrderResourceIT.createEntity(em);
        other.setApsPlan(apsPlan);
        other.setCustomerId(customer.getId());
        apsOrderRepository.saveAndFlush(other);

        postInvoice("IND-1", apsOrder.getId()).andExpect(status().isCreated());
        postInvoice("IND-1", other.getId()).andExpect(status().isBadRequest()).andExpect(jsonPath("$.message").value("error.numberexists"));
    }

    @Test
    @Transactional
    void batchSkipsOrdersInvoicedIndividually() throws Exception {
        ApsOrder other = ApsOrderResourceIT.createEntity(em);
        other.setApsPlan(apsPlan);
        other.setCustomerId(customer.getId());
        other.setPeriod(202601);
        apsOrder.setPeriod(202601);
        apsPlan.setPricing(PricingType.FIXED);
        apsOrderRepository.saveAndFlush(other);
        postInvoice("IND-1", apsOrder.getId()).andExpect(status().isCreated());
        em.flush();
        em.clear();

        restInvoiceMockMvc
            .perform(get("/api/aps-orders/batch/invoices").param("period", "202601").param("contract", apsPlan.getContract()))
            .andExpect(status().isOk());
        em.flush();
        em.clear();

        assertThat(invoiceRepository.findByApsOrderId(apsOrder.getId()).orElseThrow().getNumber()).isEqualTo("IND-1");
        assertThat(invoiceRepository.findByApsOrderId(other.getId())).isPresent();
    }

    @Test
    @Transactional
    void batchInvoicesOnlyForTheSelectedCustomer() throws Exception {
        apsOrder.setPeriod(202601);
        apsPlan.setPricing(PricingType.FIXED);
        em.flush();

        restInvoiceMockMvc
            .perform(get("/api/aps-orders/batch/invoices").param("period", "202601").param("customerId", "999999"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(0));
        assertThat(invoiceRepository.findByApsOrderId(apsOrder.getId())).isEmpty();

        restInvoiceMockMvc
            .perform(get("/api/aps-orders/batch/invoices").param("period", "202601").param("customerId", customer.getId().toString()))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(1));
        assertThat(invoiceRepository.findByApsOrderId(apsOrder.getId())).isPresent();
    }

    @Test
    @Transactional
    void plansAndOrdersCanBeFilteredForTheInvoiceForm() throws Exception {
        restInvoiceMockMvc
            .perform(get("/api/aps-plans").param("customerId", customer.getId().toString()).param("state", "ACTIVE"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(1))
            .andExpect(jsonPath("$[0].id").value(apsPlan.getId()));
        restInvoiceMockMvc
            .perform(get("/api/aps-plans").param("customerId", "999999"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(0));

        ApsOrder other = ApsOrderResourceIT.createEntity(em);
        other.setApsPlan(apsPlan);
        other.setCustomerId(customer.getId());
        apsOrderRepository.saveAndFlush(other);
        postInvoice("IND-1", apsOrder.getId()).andExpect(status().isCreated());
        restInvoiceMockMvc
            .perform(get("/api/aps-orders/info").param("apsPlanId", apsPlan.getId().toString()))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(2));
        restInvoiceMockMvc
            .perform(get("/api/aps-orders/info").param("apsPlanId", apsPlan.getId().toString()).param("notInvoiced", "true"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(1))
            .andExpect(jsonPath("$[0].id").value(other.getId()));
        customer.setState(CustomerState.ACTIVE);
        customerRepository.saveAndFlush(customer);
        restInvoiceMockMvc
            .perform(get("/api/customers/active"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.[*].vatRate").value(hasItem(customer.getVatRate())));
    }

    @Test
    @Transactional
    void createInvoiceWithExistingId() throws Exception {
        // Create the Invoice with an existing ID
        invoice.setId(1L);

        int databaseSizeBeforeCreate = invoiceRepository.findAll().size();

        // An entity with an existing ID cannot be created, so this API call must fail
        restInvoiceMockMvc
            .perform(post(ENTITY_API_URL).contentType(MediaType.APPLICATION_JSON).content(TestUtil.convertObjectToJsonBytes(invoice)))
            .andExpect(status().isBadRequest());

        // Validate the Invoice in the database
        List<Invoice> invoiceList = invoiceRepository.findAll();
        assertThat(invoiceList).hasSize(databaseSizeBeforeCreate);
    }

    @Test
    @Transactional
    void checkNumberIsRequired() throws Exception {
        int databaseSizeBeforeTest = invoiceRepository.findAll().size();
        // set the field null
        invoice.setNumber(null);

        // Create the Invoice, which fails.

        restInvoiceMockMvc
            .perform(post(ENTITY_API_URL).contentType(MediaType.APPLICATION_JSON).content(TestUtil.convertObjectToJsonBytes(invoice)))
            .andExpect(status().isBadRequest());

        List<Invoice> invoiceList = invoiceRepository.findAll();
        assertThat(invoiceList).hasSize(databaseSizeBeforeTest);
    }

    @Test
    @Transactional
    void checkIssuedIsRequired() throws Exception {
        int databaseSizeBeforeTest = invoiceRepository.findAll().size();
        // set the field null
        invoice.setIssued(null);

        // Create the Invoice, which fails.

        restInvoiceMockMvc
            .perform(post(ENTITY_API_URL).contentType(MediaType.APPLICATION_JSON).content(TestUtil.convertObjectToJsonBytes(invoice)))
            .andExpect(status().isBadRequest());

        List<Invoice> invoiceList = invoiceRepository.findAll();
        assertThat(invoiceList).hasSize(databaseSizeBeforeTest);
    }

    @Test
    @Transactional
    void checkDueDateIsRequired() throws Exception {
        int databaseSizeBeforeTest = invoiceRepository.findAll().size();
        // set the field null
        invoice.setDueDate(null);

        // Create the Invoice, which fails.

        restInvoiceMockMvc
            .perform(post(ENTITY_API_URL).contentType(MediaType.APPLICATION_JSON).content(TestUtil.convertObjectToJsonBytes(invoice)))
            .andExpect(status().isBadRequest());

        List<Invoice> invoiceList = invoiceRepository.findAll();
        assertThat(invoiceList).hasSize(databaseSizeBeforeTest);
    }

    @Test
    @Transactional
    void checkSaleDateIsRequired() throws Exception {
        int databaseSizeBeforeTest = invoiceRepository.findAll().size();
        // set the field null
        invoice.setSaleDate(null);

        // Create the Invoice, which fails.

        restInvoiceMockMvc
            .perform(post(ENTITY_API_URL).contentType(MediaType.APPLICATION_JSON).content(TestUtil.convertObjectToJsonBytes(invoice)))
            .andExpect(status().isBadRequest());

        List<Invoice> invoiceList = invoiceRepository.findAll();
        assertThat(invoiceList).hasSize(databaseSizeBeforeTest);
    }

    @Test
    @Transactional
    void checkSubtotalIsRequired() throws Exception {
        int databaseSizeBeforeTest = invoiceRepository.findAll().size();
        // set the field null
        invoice.setSubtotal(null);

        // Create the Invoice, which fails.

        restInvoiceMockMvc
            .perform(post(ENTITY_API_URL).contentType(MediaType.APPLICATION_JSON).content(TestUtil.convertObjectToJsonBytes(invoice)))
            .andExpect(status().isBadRequest());

        List<Invoice> invoiceList = invoiceRepository.findAll();
        assertThat(invoiceList).hasSize(databaseSizeBeforeTest);
    }

    @Test
    @Transactional
    void checkVatIsRequired() throws Exception {
        int databaseSizeBeforeTest = invoiceRepository.findAll().size();
        // set the field null
        invoice.setVat(null);

        // Create the Invoice, which fails.

        restInvoiceMockMvc
            .perform(post(ENTITY_API_URL).contentType(MediaType.APPLICATION_JSON).content(TestUtil.convertObjectToJsonBytes(invoice)))
            .andExpect(status().isBadRequest());

        List<Invoice> invoiceList = invoiceRepository.findAll();
        assertThat(invoiceList).hasSize(databaseSizeBeforeTest);
    }

    @Test
    @Transactional
    void checkTotalIsRequired() throws Exception {
        int databaseSizeBeforeTest = invoiceRepository.findAll().size();
        // set the field null
        invoice.setTotal(null);

        // Create the Invoice, which fails.

        restInvoiceMockMvc
            .perform(post(ENTITY_API_URL).contentType(MediaType.APPLICATION_JSON).content(TestUtil.convertObjectToJsonBytes(invoice)))
            .andExpect(status().isBadRequest());

        List<Invoice> invoiceList = invoiceRepository.findAll();
        assertThat(invoiceList).hasSize(databaseSizeBeforeTest);
    }

    @Test
    @Transactional
    void getAllInvoices() throws Exception {
        // Initialize the database
        invoiceRepository.saveAndFlush(invoice);

        // Get all the invoiceList
        restInvoiceMockMvc
            .perform(get(ENTITY_API_URL + "?sort=id,desc"))
            .andExpect(status().isOk())
            .andExpect(content().contentType(MediaType.APPLICATION_JSON_VALUE))
            .andExpect(jsonPath("$.[*].id").value(hasItem(invoice.getId().intValue())))
            .andExpect(jsonPath("$.[*].number").value(hasItem(DEFAULT_NUMBER)))
            .andExpect(jsonPath("$.[*].issued").value(hasItem(DEFAULT_ISSUED.toString())))
            .andExpect(jsonPath("$.[*].dueDate").value(hasItem(DEFAULT_DUE_DATE.toString())))
            .andExpect(jsonPath("$.[*].saleDate").value(hasItem(DEFAULT_SALE_DATE.toString())))
            .andExpect(jsonPath("$.[*].subtotal").value(hasItem(DEFAULT_SUBTOTAL.doubleValue())))
            .andExpect(jsonPath("$.[*].vat").value(hasItem(DEFAULT_VAT.doubleValue())))
            .andExpect(jsonPath("$.[*].total").value(hasItem(DEFAULT_TOTAL.doubleValue())))
            .andExpect(jsonPath("$.[*].paid").value(hasItem(DEFAULT_PAID.doubleValue())))
            .andExpect(jsonPath("$.[*].paidDate").value(hasItem(DEFAULT_PAID_DATE.toString())))
            .andExpect(jsonPath("$.[*].diff").value(hasItem(DEFAULT_DIFF.doubleValue())))
            .andExpect(jsonPath("$.[*].notes").value(hasItem(DEFAULT_NOTES)));
    }

    @Test
    @Transactional
    void getInvoice() throws Exception {
        // Initialize the database
        invoiceRepository.saveAndFlush(invoice);

        // Get the invoice
        restInvoiceMockMvc
            .perform(get(ENTITY_API_URL_ID, invoice.getId()))
            .andExpect(status().isOk())
            .andExpect(content().contentType(MediaType.APPLICATION_JSON_VALUE))
            .andExpect(jsonPath("$.id").value(invoice.getId().intValue()))
            .andExpect(jsonPath("$.number").value(DEFAULT_NUMBER))
            .andExpect(jsonPath("$.issued").value(DEFAULT_ISSUED.toString()))
            .andExpect(jsonPath("$.dueDate").value(DEFAULT_DUE_DATE.toString()))
            .andExpect(jsonPath("$.saleDate").value(DEFAULT_SALE_DATE.toString()))
            .andExpect(jsonPath("$.subtotal").value(DEFAULT_SUBTOTAL.doubleValue()))
            .andExpect(jsonPath("$.vat").value(DEFAULT_VAT.doubleValue()))
            .andExpect(jsonPath("$.total").value(DEFAULT_TOTAL.doubleValue()))
            .andExpect(jsonPath("$.paid").value(DEFAULT_PAID.doubleValue()))
            .andExpect(jsonPath("$.paidDate").value(DEFAULT_PAID_DATE.toString()))
            .andExpect(jsonPath("$.diff").value(DEFAULT_DIFF.doubleValue()))
            .andExpect(jsonPath("$.notes").value(DEFAULT_NOTES));
    }

    @Test
    @Transactional
    void getNonExistingInvoice() throws Exception {
        // Get the invoice
        restInvoiceMockMvc.perform(get(ENTITY_API_URL_ID, Long.MAX_VALUE)).andExpect(status().isNotFound());
    }

    @Test
    @Transactional
    void putExistingInvoice() throws Exception {
        // Initialize the database
        invoiceRepository.saveAndFlush(invoice);

        int databaseSizeBeforeUpdate = invoiceRepository.findAll().size();

        // Update the invoice
        Invoice updatedInvoice = invoiceRepository.findById(invoice.getId()).orElseThrow();
        // Disconnect from session so that the updates on updatedInvoice are not directly saved in db
        em.detach(updatedInvoice);
        updatedInvoice
            .number(UPDATED_NUMBER)
            .issued(UPDATED_ISSUED)
            .dueDate(UPDATED_DUE_DATE)
            .saleDate(UPDATED_SALE_DATE)
            .subtotal(UPDATED_SUBTOTAL)
            .vat(UPDATED_VAT)
            .total(UPDATED_TOTAL)
            .paid(UPDATED_PAID)
            .paidDate(UPDATED_PAID_DATE)
            .diff(UPDATED_DIFF)
            .notes(UPDATED_NOTES);

        restInvoiceMockMvc
            .perform(
                put(ENTITY_API_URL_ID, updatedInvoice.getId())
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(TestUtil.convertObjectToJsonBytes(updatedInvoice))
            )
            .andExpect(status().isOk());

        // Validate the Invoice in the database
        List<Invoice> invoiceList = invoiceRepository.findAll();
        assertThat(invoiceList).hasSize(databaseSizeBeforeUpdate);
        Invoice testInvoice = invoiceList.get(invoiceList.size() - 1);
        assertThat(testInvoice.getNumber()).isEqualTo(UPDATED_NUMBER);
        assertThat(testInvoice.getIssued()).isEqualTo(UPDATED_ISSUED);
        assertThat(testInvoice.getDueDate()).isEqualTo(UPDATED_DUE_DATE);
        assertThat(testInvoice.getSaleDate()).isEqualTo(UPDATED_SALE_DATE);
        assertThat(testInvoice.getSubtotal()).isEqualTo(UPDATED_SUBTOTAL);
        assertThat(testInvoice.getVat()).isEqualTo(UPDATED_VAT);
        assertThat(testInvoice.getTotal()).isEqualTo(UPDATED_TOTAL);
        assertThat(testInvoice.getPaid()).isEqualTo(UPDATED_PAID);
        assertThat(testInvoice.getPaidDate()).isEqualTo(UPDATED_PAID_DATE);
        assertThat(testInvoice.getDiff()).isEqualTo(UPDATED_DIFF);
        assertThat(testInvoice.getNotes()).isEqualTo(UPDATED_NOTES);
    }

    @Test
    @Transactional
    void putNonExistingInvoice() throws Exception {
        int databaseSizeBeforeUpdate = invoiceRepository.findAll().size();
        invoice.setId(longCount.incrementAndGet());

        // If the entity doesn't have an ID, it will throw BadRequestAlertException
        restInvoiceMockMvc
            .perform(
                put(ENTITY_API_URL_ID, invoice.getId())
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(TestUtil.convertObjectToJsonBytes(invoice))
            )
            .andExpect(status().isBadRequest());

        // Validate the Invoice in the database
        List<Invoice> invoiceList = invoiceRepository.findAll();
        assertThat(invoiceList).hasSize(databaseSizeBeforeUpdate);
    }

    @Test
    @Transactional
    void putWithIdMismatchInvoice() throws Exception {
        int databaseSizeBeforeUpdate = invoiceRepository.findAll().size();
        invoice.setId(longCount.incrementAndGet());

        // If url ID doesn't match entity ID, it will throw BadRequestAlertException
        restInvoiceMockMvc
            .perform(
                put(ENTITY_API_URL_ID, longCount.incrementAndGet())
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(TestUtil.convertObjectToJsonBytes(invoice))
            )
            .andExpect(status().isBadRequest());

        // Validate the Invoice in the database
        List<Invoice> invoiceList = invoiceRepository.findAll();
        assertThat(invoiceList).hasSize(databaseSizeBeforeUpdate);
    }

    @Test
    @Transactional
    void putWithMissingIdPathParamInvoice() throws Exception {
        int databaseSizeBeforeUpdate = invoiceRepository.findAll().size();
        invoice.setId(longCount.incrementAndGet());

        // If url ID doesn't match entity ID, it will throw BadRequestAlertException
        restInvoiceMockMvc
            .perform(put(ENTITY_API_URL).contentType(MediaType.APPLICATION_JSON).content(TestUtil.convertObjectToJsonBytes(invoice)))
            .andExpect(status().isMethodNotAllowed());

        // Validate the Invoice in the database
        List<Invoice> invoiceList = invoiceRepository.findAll();
        assertThat(invoiceList).hasSize(databaseSizeBeforeUpdate);
    }

    @Test
    @Transactional
    void partialUpdateInvoiceWithPatch() throws Exception {
        // Initialize the database
        invoiceRepository.saveAndFlush(invoice);

        int databaseSizeBeforeUpdate = invoiceRepository.findAll().size();

        // Update the invoice using partial update
        Invoice partialUpdatedInvoice = new Invoice();
        partialUpdatedInvoice.setId(invoice.getId());

        partialUpdatedInvoice
            .number(UPDATED_NUMBER)
            .subtotal(UPDATED_SUBTOTAL)
            .total(UPDATED_TOTAL)
            .paidDate(UPDATED_PAID_DATE)
            .notes(UPDATED_NOTES);

        restInvoiceMockMvc
            .perform(
                patch(ENTITY_API_URL_ID, partialUpdatedInvoice.getId())
                    .contentType("application/merge-patch+json")
                    .content(TestUtil.convertObjectToJsonBytes(partialUpdatedInvoice))
            )
            .andExpect(status().isOk());

        // Validate the Invoice in the database
        List<Invoice> invoiceList = invoiceRepository.findAll();
        assertThat(invoiceList).hasSize(databaseSizeBeforeUpdate);
        Invoice testInvoice = invoiceList.get(invoiceList.size() - 1);
        assertThat(testInvoice.getNumber()).isEqualTo(UPDATED_NUMBER);
        assertThat(testInvoice.getIssued()).isEqualTo(DEFAULT_ISSUED);
        assertThat(testInvoice.getDueDate()).isEqualTo(DEFAULT_DUE_DATE);
        assertThat(testInvoice.getSaleDate()).isEqualTo(DEFAULT_SALE_DATE);
        assertThat(testInvoice.getSubtotal()).isEqualTo(UPDATED_SUBTOTAL);
        assertThat(testInvoice.getVat()).isEqualTo(DEFAULT_VAT);
        assertThat(testInvoice.getTotal()).isEqualTo(UPDATED_TOTAL);
        assertThat(testInvoice.getPaid()).isNull(); // an omitted paid amount is cleared, and the difference with it
        assertThat(testInvoice.getPaidDate()).isEqualTo(UPDATED_PAID_DATE);
        assertThat(testInvoice.getDiff()).isNull();
        assertThat(testInvoice.getNotes()).isEqualTo(UPDATED_NOTES);
    }

    @Test
    @Transactional
    void fullUpdateInvoiceWithPatch() throws Exception {
        // Initialize the database
        invoiceRepository.saveAndFlush(invoice);

        int databaseSizeBeforeUpdate = invoiceRepository.findAll().size();

        // Update the invoice using partial update
        Invoice partialUpdatedInvoice = new Invoice();
        partialUpdatedInvoice.setId(invoice.getId());

        partialUpdatedInvoice
            .number(UPDATED_NUMBER)
            .issued(UPDATED_ISSUED)
            .dueDate(UPDATED_DUE_DATE)
            .saleDate(UPDATED_SALE_DATE)
            .subtotal(UPDATED_SUBTOTAL)
            .vat(UPDATED_VAT)
            .total(UPDATED_TOTAL)
            .paid(UPDATED_PAID)
            .paidDate(UPDATED_PAID_DATE)
            .diff(UPDATED_DIFF)
            .notes(UPDATED_NOTES);

        restInvoiceMockMvc
            .perform(
                patch(ENTITY_API_URL_ID, partialUpdatedInvoice.getId())
                    .contentType("application/merge-patch+json")
                    .content(TestUtil.convertObjectToJsonBytes(partialUpdatedInvoice))
            )
            .andExpect(status().isOk());

        // Validate the Invoice in the database
        List<Invoice> invoiceList = invoiceRepository.findAll();
        assertThat(invoiceList).hasSize(databaseSizeBeforeUpdate);
        Invoice testInvoice = invoiceList.get(invoiceList.size() - 1);
        assertThat(testInvoice.getNumber()).isEqualTo(UPDATED_NUMBER);
        assertThat(testInvoice.getIssued()).isEqualTo(UPDATED_ISSUED);
        assertThat(testInvoice.getDueDate()).isEqualTo(UPDATED_DUE_DATE);
        assertThat(testInvoice.getSaleDate()).isEqualTo(UPDATED_SALE_DATE);
        assertThat(testInvoice.getSubtotal()).isEqualTo(UPDATED_SUBTOTAL);
        assertThat(testInvoice.getVat()).isEqualTo(UPDATED_VAT);
        assertThat(testInvoice.getTotal()).isEqualTo(UPDATED_TOTAL);
        assertThat(testInvoice.getPaid()).isEqualTo(UPDATED_PAID);
        assertThat(testInvoice.getPaidDate()).isEqualTo(UPDATED_PAID_DATE);
        assertThat(testInvoice.getDiff()).isEqualTo(UPDATED_TOTAL - UPDATED_PAID); // calculated, not taken from the request
        assertThat(testInvoice.getNotes()).isEqualTo(UPDATED_NOTES);
    }

    @Test
    @Transactional
    void patchNonExistingInvoice() throws Exception {
        int databaseSizeBeforeUpdate = invoiceRepository.findAll().size();
        invoice.setId(longCount.incrementAndGet());

        // If the entity doesn't have an ID, it will throw BadRequestAlertException
        restInvoiceMockMvc
            .perform(
                patch(ENTITY_API_URL_ID, invoice.getId())
                    .contentType("application/merge-patch+json")
                    .content(TestUtil.convertObjectToJsonBytes(invoice))
            )
            .andExpect(status().isBadRequest());

        // Validate the Invoice in the database
        List<Invoice> invoiceList = invoiceRepository.findAll();
        assertThat(invoiceList).hasSize(databaseSizeBeforeUpdate);
    }

    @Test
    @Transactional
    void patchWithIdMismatchInvoice() throws Exception {
        int databaseSizeBeforeUpdate = invoiceRepository.findAll().size();
        invoice.setId(longCount.incrementAndGet());

        // If url ID doesn't match entity ID, it will throw BadRequestAlertException
        restInvoiceMockMvc
            .perform(
                patch(ENTITY_API_URL_ID, longCount.incrementAndGet())
                    .contentType("application/merge-patch+json")
                    .content(TestUtil.convertObjectToJsonBytes(invoice))
            )
            .andExpect(status().isBadRequest());

        // Validate the Invoice in the database
        List<Invoice> invoiceList = invoiceRepository.findAll();
        assertThat(invoiceList).hasSize(databaseSizeBeforeUpdate);
    }

    @Test
    @Transactional
    void patchWithMissingIdPathParamInvoice() throws Exception {
        int databaseSizeBeforeUpdate = invoiceRepository.findAll().size();
        invoice.setId(longCount.incrementAndGet());

        // If url ID doesn't match entity ID, it will throw BadRequestAlertException
        restInvoiceMockMvc
            .perform(patch(ENTITY_API_URL).contentType("application/merge-patch+json").content(TestUtil.convertObjectToJsonBytes(invoice)))
            .andExpect(status().isMethodNotAllowed());

        // Validate the Invoice in the database
        List<Invoice> invoiceList = invoiceRepository.findAll();
        assertThat(invoiceList).hasSize(databaseSizeBeforeUpdate);
    }

    @Test
    @Transactional
    void deleteInvoice() throws Exception {
        // Initialize the database
        invoiceRepository.saveAndFlush(invoice);

        int databaseSizeBeforeDelete = invoiceRepository.findAll().size();

        // Delete the invoice
        restInvoiceMockMvc
            .perform(delete(ENTITY_API_URL_ID, invoice.getId()).accept(MediaType.APPLICATION_JSON))
            .andExpect(status().isNoContent());

        // Validate the database contains one less item
        List<Invoice> invoiceList = invoiceRepository.findAll();
        assertThat(invoiceList).hasSize(databaseSizeBeforeDelete - 1);
    }
}
