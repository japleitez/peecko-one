package com.peecko.one.web.rest;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.hamcrest.Matchers.hasItem;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.peecko.one.IntegrationTest;
import com.peecko.one.domain.Agency;
import com.peecko.one.domain.Customer;
import com.peecko.one.domain.enumeration.CustomerState;
import com.peecko.one.repository.AgencyRepository;
import com.peecko.one.repository.CustomerRepository;
import jakarta.persistence.EntityManager;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Random;
import java.util.concurrent.atomic.AtomicLong;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

/**
 * Integration tests for the {@link CustomerResource} REST controller.
 */
@IntegrationTest
@AutoConfigureMockMvc
@WithMockUser
class CustomerResourceIT {

    private static final String DEFAULT_CODE = "AAAAAAAAAA";
    private static final String UPDATED_CODE = "BBBBBBBBBB";

    private static final String DEFAULT_NAME = "AAAAAAAAAA";
    private static final String UPDATED_NAME = "BBBBBBBBBB";

    private static final String DEFAULT_COUNTRY = "LU";
    private static final String UPDATED_COUNTRY = "FR";

    private static final CustomerState DEFAULT_STATE = CustomerState.NEW;
    private static final CustomerState UPDATED_STATE = CustomerState.TRIAL;

    private static final String DEFAULT_EMAIL_DOMAINS = "AAAAAAAAAA";
    private static final String UPDATED_EMAIL_DOMAINS = "BBBBBBBBBB";

    private static final String DEFAULT_VAT_ID = "AAAAAAAAAA";
    private static final String UPDATED_VAT_ID = "BBBBBBBBBB";

    private static final Double DEFAULT_VAT_RATE = 1D;
    private static final Double UPDATED_VAT_RATE = 2D;

    private static final String DEFAULT_BANK = "AAAAAAAAAA";
    private static final String UPDATED_BANK = "BBBBBBBBBB";

    private static final String DEFAULT_IBAN = "AAAAAAAAAA";
    private static final String UPDATED_IBAN = "BBBBBBBBBB";

    private static final String DEFAULT_LOGO = "AAAAAAAAAA";
    private static final String UPDATED_LOGO = "BBBBBBBBBB";

    private static final String DEFAULT_NOTES = "AAAAAAAAAA";
    private static final String UPDATED_NOTES = "BBBBBBBBBB";

    private static final Instant DEFAULT_CREATED = Instant.ofEpochMilli(0L);
    private static final Instant UPDATED_CREATED = Instant.now().truncatedTo(ChronoUnit.MILLIS);

    private static final Instant DEFAULT_UPDATED = Instant.ofEpochMilli(0L);
    private static final Instant UPDATED_UPDATED = Instant.now().truncatedTo(ChronoUnit.MILLIS);

    private static final Instant DEFAULT_TRIALED = Instant.ofEpochMilli(0L);
    private static final Instant UPDATED_TRIALED = Instant.now().truncatedTo(ChronoUnit.MILLIS);

    private static final Instant DEFAULT_DECLINED = Instant.ofEpochMilli(0L);
    private static final Instant UPDATED_DECLINED = Instant.now().truncatedTo(ChronoUnit.MILLIS);

    private static final Instant DEFAULT_ACTIVATED = Instant.ofEpochMilli(0L);
    private static final Instant UPDATED_ACTIVATED = Instant.now().truncatedTo(ChronoUnit.MILLIS);

    private static final Instant DEFAULT_CLOSED = Instant.ofEpochMilli(0L);
    private static final Instant UPDATED_CLOSED = Instant.now().truncatedTo(ChronoUnit.MILLIS);

    private static final String ENTITY_API_URL = "/api/customers";
    private static final String ENTITY_API_URL_ID = ENTITY_API_URL + "/{id}";

    private static Random random = new Random();
    private static AtomicLong longCount = new AtomicLong(random.nextInt() + (2 * Integer.MAX_VALUE));

    @Autowired
    private CustomerRepository customerRepository;

    @Autowired
    private AgencyRepository agencyRepository;

    @Autowired
    private EntityManager em;

    @Autowired
    private MockMvc restCustomerMockMvc;

    private Customer customer;

    private Agency agency;

    /**
     * Create an entity for this test.
     *
     * This is a static method, as tests for other entities might also need it,
     * if they test an entity which requires the current entity.
     */
    public static Customer createEntity(EntityManager em) {
        Customer customer = new Customer()
            .code(DEFAULT_CODE)
            .name(DEFAULT_NAME)
            .country(DEFAULT_COUNTRY)
            .state(DEFAULT_STATE)
            .billingEmail(DEFAULT_EMAIL_DOMAINS)
            .vatId(DEFAULT_VAT_ID)
            .vatRate(DEFAULT_VAT_RATE)
            .license("CUSTOMER-LICENSE")
            .bank(DEFAULT_BANK)
            .iban(DEFAULT_IBAN)
            .logo(DEFAULT_LOGO)
            .notes(DEFAULT_NOTES)
            .created(DEFAULT_CREATED)
            .updated(DEFAULT_UPDATED)
            .trialed(DEFAULT_TRIALED)
            .declined(DEFAULT_DECLINED)
            .activated(DEFAULT_ACTIVATED)
            .closed(DEFAULT_CLOSED);
        return customer;
    }

    /**
     * Create an updated entity for this test.
     *
     * This is a static method, as tests for other entities might also need it,
     * if they test an entity which requires the current entity.
     */
    public static Customer createUpdatedEntity(EntityManager em) {
        Customer customer = new Customer()
            .code(UPDATED_CODE)
            .name(UPDATED_NAME)
            .country(UPDATED_COUNTRY)
            .state(UPDATED_STATE)
            .billingEmail(UPDATED_EMAIL_DOMAINS)
            .vatId(UPDATED_VAT_ID)
            .bank(UPDATED_BANK)
            .iban(UPDATED_IBAN)
            .logo(UPDATED_LOGO)
            .notes(UPDATED_NOTES)
            .created(UPDATED_CREATED)
            .updated(UPDATED_UPDATED)
            .trialed(UPDATED_TRIALED)
            .declined(UPDATED_DECLINED)
            .activated(UPDATED_ACTIVATED)
            .closed(UPDATED_CLOSED);
        return customer;
    }

    @BeforeEach
    public void initTest() {
        agency = AgencyResourceIT.createEntity(em);
        agency.setId(1L);
        agency = agencyRepository.saveAndFlush(agency);

        customer = createEntity(em);
        customer.setAgency(agency);
    }

    @Test
    @Transactional
    void createCustomer() throws Exception {
        int databaseSizeBeforeCreate = customerRepository.findAll().size();
        // Create the Customer
        restCustomerMockMvc
            .perform(post(ENTITY_API_URL).contentType(MediaType.APPLICATION_JSON).content(TestUtil.convertObjectToJsonBytes(customer)))
            .andExpect(status().isCreated());

        // Validate the Customer in the database
        List<Customer> customerList = customerRepository.findAll();
        assertThat(customerList).hasSize(databaseSizeBeforeCreate + 1);
        Customer testCustomer = customerList.get(customerList.size() - 1);
        assertThat(testCustomer.getCode()).isEqualTo(DEFAULT_CODE);
        assertThat(testCustomer.getName()).isEqualTo(DEFAULT_NAME);
        assertThat(testCustomer.getCountry()).isEqualTo(DEFAULT_COUNTRY);
        assertThat(testCustomer.getState()).isEqualTo(DEFAULT_STATE);
        assertThat(testCustomer.getBillingEmail()).isEqualTo(DEFAULT_EMAIL_DOMAINS);
        assertThat(testCustomer.getVatId()).isEqualTo(DEFAULT_VAT_ID);
        assertThat(testCustomer.getVatRate()).isEqualTo(DEFAULT_VAT_RATE);
        assertThat(testCustomer.getBank()).isEqualTo(DEFAULT_BANK);
        assertThat(testCustomer.getIban()).isEqualTo(DEFAULT_IBAN);
        assertThat(testCustomer.getLogo()).isEqualTo(DEFAULT_LOGO);
        assertThat(testCustomer.getNotes()).isEqualTo(DEFAULT_NOTES);
    }

    @Test
    @Transactional
    void createCustomerWithExistingId() throws Exception {
        // Create the Customer with an existing ID
        customer.setId(1L);

        int databaseSizeBeforeCreate = customerRepository.findAll().size();

        // An entity with an existing ID cannot be created, so this API call must fail
        restCustomerMockMvc
            .perform(post(ENTITY_API_URL).contentType(MediaType.APPLICATION_JSON).content(TestUtil.convertObjectToJsonBytes(customer)))
            .andExpect(status().isBadRequest());

        // Validate the Customer in the database
        List<Customer> customerList = customerRepository.findAll();
        assertThat(customerList).hasSize(databaseSizeBeforeCreate);
    }

    @Test
    @Transactional
    void checkCodeIsRequired() throws Exception {
        int databaseSizeBeforeTest = customerRepository.findAll().size();
        // set the field null
        customer.setCode(null);

        // Create the Customer, which fails.

        restCustomerMockMvc
            .perform(post(ENTITY_API_URL).contentType(MediaType.APPLICATION_JSON).content(TestUtil.convertObjectToJsonBytes(customer)))
            .andExpect(status().isBadRequest());

        List<Customer> customerList = customerRepository.findAll();
        assertThat(customerList).hasSize(databaseSizeBeforeTest);
    }

    @Test
    @Transactional
    void checkNameIsRequired() throws Exception {
        int databaseSizeBeforeTest = customerRepository.findAll().size();
        // set the field null
        customer.setName(null);

        // Create the Customer, which fails.

        restCustomerMockMvc
            .perform(post(ENTITY_API_URL).contentType(MediaType.APPLICATION_JSON).content(TestUtil.convertObjectToJsonBytes(customer)))
            .andExpect(status().isBadRequest());

        List<Customer> customerList = customerRepository.findAll();
        assertThat(customerList).hasSize(databaseSizeBeforeTest);
    }

    @Test
    @Transactional
    void checkCountryIsRequired() throws Exception {
        int databaseSizeBeforeTest = customerRepository.findAll().size();
        // set the field null
        customer.setCountry(null);

        // Create the Customer, which fails.

        restCustomerMockMvc
            .perform(post(ENTITY_API_URL).contentType(MediaType.APPLICATION_JSON).content(TestUtil.convertObjectToJsonBytes(customer)))
            .andExpect(status().isBadRequest());

        List<Customer> customerList = customerRepository.findAll();
        assertThat(customerList).hasSize(databaseSizeBeforeTest);
    }

    @Test
    @Transactional
    void checkStateIsRequired() throws Exception {
        int databaseSizeBeforeTest = customerRepository.findAll().size();
        // set the field null
        customer.setState(null);

        // Create the Customer, which fails.

        restCustomerMockMvc
            .perform(post(ENTITY_API_URL).contentType(MediaType.APPLICATION_JSON).content(TestUtil.convertObjectToJsonBytes(customer)))
            .andExpect(status().isBadRequest());

        List<Customer> customerList = customerRepository.findAll();
        assertThat(customerList).hasSize(databaseSizeBeforeTest);
    }

    @Test
    @Transactional
    void checkVatRateIsRequired() throws Exception {
        int databaseSizeBeforeTest = customerRepository.findAll().size();
        // set the field null
        customer.setVatRate(null);

        // Create the Customer, which fails.

        restCustomerMockMvc
            .perform(post(ENTITY_API_URL).contentType(MediaType.APPLICATION_JSON).content(TestUtil.convertObjectToJsonBytes(customer)))
            .andExpect(status().isBadRequest());

        List<Customer> customerList = customerRepository.findAll();
        assertThat(customerList).hasSize(databaseSizeBeforeTest);
    }

    @Test
    @Transactional
    void deniesAccessToCustomersOfAnotherAgency() throws Exception {
        Customer foreign = customerRepository.saveAndFlush(customer.agency(createOtherAgency()));
        em.detach(foreign);
        Long id = foreign.getId();
        byte[] body = TestUtil.convertObjectToJsonBytes(foreign.name(UPDATED_NAME));

        restCustomerMockMvc.perform(get(ENTITY_API_URL_ID, id)).andExpect(status().isNotFound());
        restCustomerMockMvc
            .perform(put(ENTITY_API_URL_ID, id).contentType(MediaType.APPLICATION_JSON).content(body))
            .andExpect(status().isBadRequest());
        restCustomerMockMvc
            .perform(patch(ENTITY_API_URL_ID, id).contentType("application/merge-patch+json").content(body))
            .andExpect(status().isBadRequest());
        restCustomerMockMvc.perform(delete(ENTITY_API_URL_ID, id));

        em.flush();
        em.clear();
        assertThat(customerRepository.findById(id).orElseThrow().getName()).isEqualTo(DEFAULT_NAME);
    }

    @Test
    @Transactional
    void ignoresTheAgencySentByTheClient() throws Exception {
        Agency other = createOtherAgency();

        restCustomerMockMvc
            .perform(
                post(ENTITY_API_URL)
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(TestUtil.convertObjectToJsonBytes(customer.agency(other)))
            )
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.agency.id").value(agency.getId().intValue()));

        Customer saved = customerRepository.findByCustomerCode(DEFAULT_CODE).orElseThrow();
        em.detach(saved);
        restCustomerMockMvc
            .perform(
                put(ENTITY_API_URL_ID, saved.getId())
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(TestUtil.convertObjectToJsonBytes(saved.agency(other)))
            )
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.agency.id").value(agency.getId().intValue()));
    }

    private Agency createOtherAgency() {
        Agency other = em.merge(AgencyResourceIT.createEntity(em));
        em.flush();
        return other;
    }

    @Test
    @Transactional
    void rejectsCodeUsedByAnotherCustomer() throws Exception {
        customerRepository.saveAndFlush(customer);
        Customer other = createEntity(em).agency(agency).code("OTHER");
        customerRepository.saveAndFlush(other);
        em.detach(other);
        String expected = "The customer code aaaaaaaaaa is already in use";

        Customer created = createEntity(em).agency(agency).code("aaaaaaaaaa");
        restCustomerMockMvc
            .perform(post(ENTITY_API_URL).contentType(MediaType.APPLICATION_JSON).content(TestUtil.convertObjectToJsonBytes(created)))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.detail").value(expected));

        byte[] update = TestUtil.convertObjectToJsonBytes(other.code("aaaaaaaaaa"));
        restCustomerMockMvc
            .perform(put(ENTITY_API_URL_ID, other.getId()).contentType(MediaType.APPLICATION_JSON).content(update))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.detail").value(expected));
        restCustomerMockMvc
            .perform(patch(ENTITY_API_URL_ID, other.getId()).contentType("application/merge-patch+json").content(update))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.detail").value(expected));
    }

    @Test
    @Transactional
    void databaseRejectsDuplicateCode() {
        customerRepository.saveAndFlush(customer);
        Customer duplicate = createEntity(em).agency(agency);

        assertThatThrownBy(() -> customerRepository.saveAndFlush(duplicate))
            .isInstanceOf(DataIntegrityViolationException.class)
            .hasMessageContaining("uc_customer_code");
    }

    @Test
    @Transactional
    void suggestsAvailableCode() throws Exception {
        expectAvailableCode("LULUXEMBOU", "LULUXEMBOU");

        customerRepository.saveAndFlush(customer.code("LULUXEMBOU"));
        expectAvailableCode("luluxembou", "LULUXEMB02");

        customerRepository.saveAndFlush(createEntity(em).agency(agency).code("LULUXEMB02"));
        expectAvailableCode("LULUXEMBOU", "LULUXEMB03");
    }

    private void expectAvailableCode(String preferred, String expected) throws Exception {
        restCustomerMockMvc
            .perform(get(ENTITY_API_URL + "/available-code").param("code", preferred))
            .andExpect(status().isOk())
            .andExpect(content().string(expected));
    }

    @Test
    @Transactional
    void searchCustomersIgnoresCase() throws Exception {
        customerRepository.saveAndFlush(customer);

        for (String param : List.of("code", "name")) {
            restCustomerMockMvc
                .perform(get(ENTITY_API_URL).param(param, "aaaa"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.[*].id").value(hasItem(customer.getId().intValue())));
        }
    }

    @Test
    @Transactional
    void getAllCustomers() throws Exception {
        // Initialize the database
        customerRepository.saveAndFlush(customer);

        // Get all the customerList
        restCustomerMockMvc
            .perform(get(ENTITY_API_URL))
            .andExpect(status().isOk())
            .andExpect(content().contentType(MediaType.APPLICATION_JSON_VALUE))
            .andExpect(jsonPath("$.[*].id").value(hasItem(customer.getId().intValue())))
            .andExpect(jsonPath("$.[*].code").value(hasItem(DEFAULT_CODE)))
            .andExpect(jsonPath("$.[*].name").value(hasItem(DEFAULT_NAME)))
            .andExpect(jsonPath("$.[*].country").value(hasItem(DEFAULT_COUNTRY)))
            .andExpect(jsonPath("$.[*].state").value(hasItem(DEFAULT_STATE.toString())))
            .andExpect(jsonPath("$.[*].vatId").value(hasItem(DEFAULT_VAT_ID)))
            .andExpect(jsonPath("$.[*].bank").value(hasItem(DEFAULT_BANK)))
            .andExpect(jsonPath("$.[*].iban").value(hasItem(DEFAULT_IBAN)))
            .andExpect(jsonPath("$.[*].logo").value(hasItem(DEFAULT_LOGO)))
            .andExpect(jsonPath("$.[*].notes").value(hasItem(DEFAULT_NOTES)))
            .andExpect(jsonPath("$.[*].created").value(hasItem(DEFAULT_CREATED.toString())))
            .andExpect(jsonPath("$.[*].updated").value(hasItem(DEFAULT_UPDATED.toString())))
            .andExpect(jsonPath("$.[*].trialed").value(hasItem(DEFAULT_TRIALED.toString())))
            .andExpect(jsonPath("$.[*].declined").value(hasItem(DEFAULT_DECLINED.toString())))
            .andExpect(jsonPath("$.[*].activated").value(hasItem(DEFAULT_ACTIVATED.toString())))
            .andExpect(jsonPath("$.[*].closed").value(hasItem(DEFAULT_CLOSED.toString())));
    }

    @Test
    @Transactional
    void getCustomer() throws Exception {
        // Initialize the database
        customerRepository.saveAndFlush(customer);

        // Get the customer
        restCustomerMockMvc
            .perform(get(ENTITY_API_URL_ID, customer.getId()))
            .andExpect(status().isOk())
            .andExpect(content().contentType(MediaType.APPLICATION_JSON_VALUE))
            .andExpect(jsonPath("$.id").value(customer.getId().intValue()))
            .andExpect(jsonPath("$.code").value(DEFAULT_CODE))
            .andExpect(jsonPath("$.name").value(DEFAULT_NAME))
            .andExpect(jsonPath("$.country").value(DEFAULT_COUNTRY))
            .andExpect(jsonPath("$.state").value(DEFAULT_STATE.toString()))
            .andExpect(jsonPath("$.vatId").value(DEFAULT_VAT_ID))
            .andExpect(jsonPath("$.bank").value(DEFAULT_BANK))
            .andExpect(jsonPath("$.iban").value(DEFAULT_IBAN))
            .andExpect(jsonPath("$.logo").value(DEFAULT_LOGO))
            .andExpect(jsonPath("$.notes").value(DEFAULT_NOTES))
            .andExpect(jsonPath("$.created").value(DEFAULT_CREATED.toString()))
            .andExpect(jsonPath("$.updated").value(DEFAULT_UPDATED.toString()))
            .andExpect(jsonPath("$.trialed").value(DEFAULT_TRIALED.toString()))
            .andExpect(jsonPath("$.declined").value(DEFAULT_DECLINED.toString()))
            .andExpect(jsonPath("$.activated").value(DEFAULT_ACTIVATED.toString()))
            .andExpect(jsonPath("$.closed").value(DEFAULT_CLOSED.toString()));
    }

    @Test
    @Transactional
    void getNonExistingCustomer() throws Exception {
        // Get the customer
        restCustomerMockMvc.perform(get(ENTITY_API_URL_ID, Long.MAX_VALUE)).andExpect(status().isNotFound());
    }

    @Test
    @Transactional
    void putExistingCustomer() throws Exception {
        // Initialize the database
        customerRepository.saveAndFlush(customer);

        int databaseSizeBeforeUpdate = customerRepository.findAll().size();

        // Update the customer
        Customer updatedCustomer = customerRepository.findById(customer.getId()).orElseThrow();
        // Disconnect from session so that the updates on updatedCustomer are not directly saved in db
        em.detach(updatedCustomer);
        updatedCustomer
            .code(UPDATED_CODE)
            .name(UPDATED_NAME)
            .state(UPDATED_STATE)
            .country(UPDATED_COUNTRY)
            .billingEmail(UPDATED_EMAIL_DOMAINS)
            .vatId(UPDATED_VAT_ID)
            .vatRate(UPDATED_VAT_RATE)
            .bank(UPDATED_BANK)
            .iban(UPDATED_IBAN)
            .logo(UPDATED_LOGO)
            .notes(UPDATED_NOTES);

        restCustomerMockMvc
            .perform(
                put(ENTITY_API_URL_ID, updatedCustomer.getId())
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(TestUtil.convertObjectToJsonBytes(updatedCustomer))
            )
            .andExpect(status().isOk());

        // Validate the Customer in the database
        List<Customer> customerList = customerRepository.findAll();
        assertThat(customerList).hasSize(databaseSizeBeforeUpdate);
        Customer testCustomer = customerList.get(customerList.size() - 1);

        assertThat(testCustomer.getCode()).isEqualTo(UPDATED_CODE);
        assertThat(testCustomer.getName()).isEqualTo(UPDATED_NAME);
        assertThat(testCustomer.getState()).isEqualTo(UPDATED_STATE);
        assertThat(testCustomer.getBillingEmail()).isEqualTo(UPDATED_EMAIL_DOMAINS);
        assertThat(testCustomer.getVatId()).isEqualTo(UPDATED_VAT_ID);
        assertThat(testCustomer.getBank()).isEqualTo(UPDATED_BANK);
        assertThat(testCustomer.getIban()).isEqualTo(UPDATED_IBAN);
        assertThat(testCustomer.getLogo()).isEqualTo(UPDATED_LOGO);
        assertThat(testCustomer.getNotes()).isEqualTo(UPDATED_NOTES);

        assertThat(testCustomer.getCountry()).isEqualTo(UPDATED_COUNTRY);
    }

    @Test
    @Transactional
    void putNonExistingCustomer() throws Exception {
        int databaseSizeBeforeUpdate = customerRepository.findAll().size();
        customer.setId(longCount.incrementAndGet());

        // If the entity doesn't have an ID, it will throw BadRequestAlertException
        restCustomerMockMvc
            .perform(
                put(ENTITY_API_URL_ID, customer.getId())
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(TestUtil.convertObjectToJsonBytes(customer))
            )
            .andExpect(status().isBadRequest());

        // Validate the Customer in the database
        List<Customer> customerList = customerRepository.findAll();
        assertThat(customerList).hasSize(databaseSizeBeforeUpdate);
    }

    @Test
    @Transactional
    void putWithIdMismatchCustomer() throws Exception {
        int databaseSizeBeforeUpdate = customerRepository.findAll().size();
        customer.setId(longCount.incrementAndGet());

        // If url ID doesn't match entity ID, it will throw BadRequestAlertException
        restCustomerMockMvc
            .perform(
                put(ENTITY_API_URL_ID, longCount.incrementAndGet())
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(TestUtil.convertObjectToJsonBytes(customer))
            )
            .andExpect(status().isBadRequest());

        // Validate the Customer in the database
        List<Customer> customerList = customerRepository.findAll();
        assertThat(customerList).hasSize(databaseSizeBeforeUpdate);
    }

    @Test
    @Transactional
    void putWithMissingIdPathParamCustomer() throws Exception {
        int databaseSizeBeforeUpdate = customerRepository.findAll().size();
        customer.setId(longCount.incrementAndGet());

        // If url ID doesn't match entity ID, it will throw BadRequestAlertException
        restCustomerMockMvc
            .perform(put(ENTITY_API_URL).contentType(MediaType.APPLICATION_JSON).content(TestUtil.convertObjectToJsonBytes(customer)))
            .andExpect(status().isMethodNotAllowed());

        // Validate the Customer in the database
        List<Customer> customerList = customerRepository.findAll();
        assertThat(customerList).hasSize(databaseSizeBeforeUpdate);
    }

    @Test
    @Transactional
    void partialUpdateCustomerWithPatch() throws Exception {
        // Initialize the database
        customerRepository.saveAndFlush(customer);

        int databaseSizeBeforeUpdate = customerRepository.findAll().size();

        // Update the customer using partial update
        Customer partialUpdatedCustomer = new Customer();
        partialUpdatedCustomer.setId(customer.getId());

        // without a state and a country, which must remain
        partialUpdatedCustomer.code(UPDATED_CODE).name(UPDATED_NAME).logo(UPDATED_LOGO);

        restCustomerMockMvc
            .perform(
                patch(ENTITY_API_URL_ID, partialUpdatedCustomer.getId())
                    .contentType("application/merge-patch+json")
                    .content(TestUtil.convertObjectToJsonBytes(partialUpdatedCustomer))
            )
            .andExpect(status().isOk());

        // Validate the Customer in the database
        List<Customer> customerList = customerRepository.findAll();
        assertThat(customerList).hasSize(databaseSizeBeforeUpdate);
        Customer testCustomer = customerList.get(customerList.size() - 1);

        assertThat(testCustomer.getCode()).isEqualTo(UPDATED_CODE);
        assertThat(testCustomer.getName()).isEqualTo(UPDATED_NAME);
        assertThat(testCustomer.getState()).isEqualTo(DEFAULT_STATE);
        assertThat(testCustomer.getLogo()).isEqualTo(UPDATED_LOGO);

        assertThat(testCustomer.getVatId()).isEqualTo(DEFAULT_VAT_ID);
        assertThat(testCustomer.getBank()).isEqualTo(DEFAULT_BANK);
        assertThat(testCustomer.getIban()).isEqualTo(DEFAULT_IBAN);
        assertThat(testCustomer.getNotes()).isEqualTo(DEFAULT_NOTES);

        assertThat(testCustomer.getCountry()).isEqualTo(DEFAULT_COUNTRY);
        assertThat(testCustomer.getVatRate()).isEqualTo(DEFAULT_VAT_RATE);
    }

    @Test
    @Transactional
    void fullUpdateCustomerWithPatch() throws Exception {
        // Initialize the database
        customerRepository.saveAndFlush(customer);

        int databaseSizeBeforeUpdate = customerRepository.findAll().size();

        // Update the customer using partial update
        Customer partialUpdatedCustomer = new Customer();
        partialUpdatedCustomer.setId(customer.getId());

        partialUpdatedCustomer
            .code(UPDATED_CODE)
            .name(UPDATED_NAME)
            .country(UPDATED_COUNTRY)
            .license("LICENSE")
            .state(UPDATED_STATE)
            .billingEmail(UPDATED_EMAIL_DOMAINS)
            .vatId(UPDATED_VAT_ID)
            .vatRate(UPDATED_VAT_RATE)
            .bank(UPDATED_BANK)
            .iban(UPDATED_IBAN)
            .logo(UPDATED_LOGO)
            .notes(UPDATED_NOTES)
            .created(UPDATED_CREATED)
            .updated(UPDATED_UPDATED)
            .trialed(UPDATED_TRIALED)
            .declined(UPDATED_DECLINED)
            .activated(UPDATED_ACTIVATED)
            .closed(UPDATED_CLOSED);

        restCustomerMockMvc
            .perform(
                patch(ENTITY_API_URL_ID, partialUpdatedCustomer.getId())
                    .contentType("application/merge-patch+json")
                    .content(TestUtil.convertObjectToJsonBytes(partialUpdatedCustomer))
            )
            .andExpect(status().isOk());

        // Validate the Customer in the database
        List<Customer> customerList = customerRepository.findAll();
        assertThat(customerList).hasSize(databaseSizeBeforeUpdate);
        Customer testCustomer = customerList.get(customerList.size() - 1);
        assertThat(testCustomer.getCode()).isEqualTo(UPDATED_CODE);
        assertThat(testCustomer.getName()).isEqualTo(UPDATED_NAME);
        assertThat(testCustomer.getState()).isEqualTo(UPDATED_STATE);
        assertThat(testCustomer.getBillingEmail()).isEqualTo(UPDATED_EMAIL_DOMAINS);
        assertThat(testCustomer.getVatId()).isEqualTo(UPDATED_VAT_ID);
        assertThat(testCustomer.getBank()).isEqualTo(UPDATED_BANK);
        assertThat(testCustomer.getIban()).isEqualTo(UPDATED_IBAN);
        assertThat(testCustomer.getLogo()).isEqualTo(UPDATED_LOGO);
        assertThat(testCustomer.getNotes()).isEqualTo(UPDATED_NOTES);

        assertThat(testCustomer.getCountry()).isEqualTo(UPDATED_COUNTRY);
        assertThat(testCustomer.getLicense()).isEqualTo("LICENSE");
        assertThat(testCustomer.getVatRate()).isEqualTo(UPDATED_VAT_RATE);
    }

    @Test
    @Transactional
    void patchNonExistingCustomer() throws Exception {
        int databaseSizeBeforeUpdate = customerRepository.findAll().size();
        customer.setId(longCount.incrementAndGet());

        // If the entity doesn't have an ID, it will throw BadRequestAlertException
        restCustomerMockMvc
            .perform(
                patch(ENTITY_API_URL_ID, customer.getId())
                    .contentType("application/merge-patch+json")
                    .content(TestUtil.convertObjectToJsonBytes(customer))
            )
            .andExpect(status().isBadRequest());

        // Validate the Customer in the database
        List<Customer> customerList = customerRepository.findAll();
        assertThat(customerList).hasSize(databaseSizeBeforeUpdate);
    }

    @Test
    @Transactional
    void patchWithIdMismatchCustomer() throws Exception {
        int databaseSizeBeforeUpdate = customerRepository.findAll().size();
        customer.setId(longCount.incrementAndGet());

        // If url ID doesn't match entity ID, it will throw BadRequestAlertException
        restCustomerMockMvc
            .perform(
                patch(ENTITY_API_URL_ID, longCount.incrementAndGet())
                    .contentType("application/merge-patch+json")
                    .content(TestUtil.convertObjectToJsonBytes(customer))
            )
            .andExpect(status().isBadRequest());

        // Validate the Customer in the database
        List<Customer> customerList = customerRepository.findAll();
        assertThat(customerList).hasSize(databaseSizeBeforeUpdate);
    }

    @Test
    @Transactional
    void patchWithMissingIdPathParamCustomer() throws Exception {
        int databaseSizeBeforeUpdate = customerRepository.findAll().size();
        customer.setId(longCount.incrementAndGet());

        // If url ID doesn't match entity ID, it will throw BadRequestAlertException
        restCustomerMockMvc
            .perform(patch(ENTITY_API_URL).contentType("application/merge-patch+json").content(TestUtil.convertObjectToJsonBytes(customer)))
            .andExpect(status().isMethodNotAllowed());

        // Validate the Customer in the database
        List<Customer> customerList = customerRepository.findAll();
        assertThat(customerList).hasSize(databaseSizeBeforeUpdate);
    }

    @Test
    @Transactional
    void deleteCustomer() throws Exception {
        // Initialize the database
        customerRepository.saveAndFlush(customer);

        int databaseSizeBeforeDelete = customerRepository.findAll().size();

        // Delete the customer
        restCustomerMockMvc
            .perform(delete(ENTITY_API_URL_ID, customer.getId()).accept(MediaType.APPLICATION_JSON))
            .andExpect(status().isNoContent());

        // Validate the database contains one less item
        List<Customer> customerList = customerRepository.findAll();
        assertThat(customerList).hasSize(databaseSizeBeforeDelete - 1);
    }
}
