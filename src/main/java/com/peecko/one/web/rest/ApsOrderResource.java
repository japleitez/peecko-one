package com.peecko.one.web.rest;

import com.peecko.one.domain.*;
import com.peecko.one.domain.dto.ApsOrderInfo;
import com.peecko.one.domain.enumeration.ContactType;
import com.peecko.one.repository.AgencyRepository;
import com.peecko.one.repository.ContactRepository;
import com.peecko.one.repository.CustomerRepository;
import com.peecko.one.repository.InvoiceRepository;
import com.peecko.one.service.*;
import com.peecko.one.service.request.ApsOrderBatchRequest;
import com.peecko.one.service.request.ApsOrderListRequest;
import com.peecko.one.utils.PeriodUtils;
import com.peecko.one.web.rest.errors.BadRequestAlertException;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import java.net.URI;
import java.net.URISyntaxException;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import tech.jhipster.web.util.HeaderUtil;
import tech.jhipster.web.util.ResponseUtil;

/**
 * REST controller for managing {@link ApsOrder}.
 */
@RestController
@RequestMapping("/api/aps-orders")
@Transactional
public class ApsOrderResource {

    private final Logger log = LoggerFactory.getLogger(ApsOrderResource.class);
    private static final String ENTITY_NAME = "apsOrder";
    private final InvoiceRepository invoiceRepository;
    private final CustomerRepository customerRepository;
    private final ContactRepository contactRepository;

    @Value("${jhipster.clientApp.name}")
    private String applicationName;

    private final UserService userService;
    private final InvoiceService invoiceService;
    private final InvoicePdfService invoicePdfService;
    private final ApsOrderService apsOrderService;
    private final ApsMembershipService apsMembershipService;
    private final AgencyRepository agencyRepository;

    public ApsOrderResource(
        UserService userService,
        InvoiceService invoiceService,
        InvoicePdfService invoicePdfService,
        ApsOrderService apsOrderService,
        ApsMembershipService apsMembershipService,
        InvoiceRepository invoiceRepository,
        AgencyRepository agencyRepository,
        CustomerRepository customerRepository,
        ContactRepository contactRepository
    ) {
        this.userService = userService;
        this.invoiceService = invoiceService;
        this.invoicePdfService = invoicePdfService;
        this.apsOrderService = apsOrderService;
        this.apsMembershipService = apsMembershipService;
        this.invoiceRepository = invoiceRepository;
        this.agencyRepository = agencyRepository;
        this.customerRepository = customerRepository;
        this.contactRepository = contactRepository;
    }

    /**
     * {@code POST  /aps-orders} : Create a new apsOrder.
     *
     * @param apsOrder the apsOrder to create.
     * @return the {@link ResponseEntity} with status {@code 201 (Created)} and with body the new apsOrder, or with status {@code 400 (Bad Request)} if the apsOrder has already an ID.
     * @throws URISyntaxException if the Location URI syntax is incorrect.
     */
    @PostMapping("")
    public ResponseEntity<ApsOrder> createApsOrder(@Valid @RequestBody ApsOrder apsOrder) throws URISyntaxException {
        log.debug("REST request to save ApsOrder : {}", apsOrder);
        if (apsOrder.getId() != null) {
            throw new BadRequestAlertException("A new apsOrder cannot already have an ID", ENTITY_NAME, "idexists");
        }
        ApsOrder result = apsOrderService.create(apsOrder);
        return ResponseEntity
            .created(new URI("/api/aps-orders/" + result.getId()))
            .headers(HeaderUtil.createEntityCreationAlert(applicationName, false, ENTITY_NAME, result.getId().toString()))
            .body(result);
    }

    /**
     * {@code PUT  /aps-orders/:id} : Updates an existing apsOrder.
     *
     * @param id the id of the apsOrder to save.
     * @param apsOrder the apsOrder to update.
     * @return the {@link ResponseEntity} with status {@code 200 (OK)} and with body the updated apsOrder,
     * or with status {@code 400 (Bad Request)} if the apsOrder is not valid,
     * or with status {@code 500 (Internal Server Error)} if the apsOrder couldn't be updated.
     * @throws URISyntaxException if the Location URI syntax is incorrect.
     */
    @PutMapping("/{id}")
    public ResponseEntity<ApsOrder> updateApsOrder(
        @PathVariable(value = "id", required = false) final Long id,
        @Valid @RequestBody ApsOrder apsOrder
    ) throws URISyntaxException {
        log.debug("REST request to update ApsOrder : {}, {}", id, apsOrder);
        validateUpdateInput(apsOrder, id);
        Optional<ApsOrder> result = apsOrderService.partialUpdateApsOrder(apsOrder);
        return ResponseUtil.wrapOrNotFound(
            result,
            HeaderUtil.createEntityUpdateAlert(applicationName, false, ENTITY_NAME, apsOrder.getId().toString())
        );
    }

    /**
     * {@code PATCH  /aps-orders/:id} : Partial updates given fields of an existing apsOrder, field will ignore if it is null
     *
     * @param id the id of the apsOrder to save.
     * @param apsOrder the apsOrder to update.
     * @return the {@link ResponseEntity} with status {@code 200 (OK)} and with body the updated apsOrder,
     * or with status {@code 400 (Bad Request)} if the apsOrder is not valid,
     * or with status {@code 404 (Not Found)} if the apsOrder is not found,
     * or with status {@code 500 (Internal Server Error)} if the apsOrder couldn't be updated.
     * @throws URISyntaxException if the Location URI syntax is incorrect.
     */
    @PatchMapping(value = "/{id}", consumes = { "application/json", "application/merge-patch+json" })
    public ResponseEntity<ApsOrder> partialUpdateApsOrder(
        @PathVariable(value = "id", required = false) final Long id,
        @NotNull @RequestBody ApsOrder apsOrder
    ) throws URISyntaxException {
        log.debug("REST request to partial update ApsOrder partially : {}, {}", id, apsOrder);
        validateUpdateInput(apsOrder, id);
        Optional<ApsOrder> result = apsOrderService.partialUpdateApsOrder(apsOrder);
        return ResponseUtil.wrapOrNotFound(
            result,
            HeaderUtil.createEntityUpdateAlert(applicationName, false, ENTITY_NAME, apsOrder.getId().toString())
        );
    }

    private void validateUpdateInput(ApsOrder apsOrder, Long id) {
        if (apsOrder.getId() == null) {
            throw new BadRequestAlertException("Invalid id", ENTITY_NAME, "idnull");
        }
        if (!Objects.equals(id, apsOrder.getId())) {
            throw new BadRequestAlertException("Invalid ID", ENTITY_NAME, "idinvalid");
        }
        if (apsOrderService.notFound(id)) {
            throw new BadRequestAlertException("Entity not found", ENTITY_NAME, "idnotfound");
        }
    }

    /**
     * {@code GET  /aps-orders/filtered} : get the apsOrdersInfo filtered by customer and periods.
     *
     * @return the {@link ResponseEntity} with status {@code 200 (OK)} and the list of apsOrderInfos in body.
     */
    @GetMapping("/info")
    public List<ApsOrderInfo> getAllApsOrders(
        @RequestParam(required = false) String customer,
        @RequestParam(required = false) String contract,
        @RequestParam(required = false) Integer period,
        @RequestParam(required = false) Integer starts,
        @RequestParam(required = false) Integer ends,
        @RequestParam(required = false) Long apsPlanId,
        @RequestParam(required = false, defaultValue = "false") boolean notInvoiced
    ) {
        log.info("REST request to get ApsOrders------------------");
        ApsOrderListRequest request = new ApsOrderListRequest(customer, contract, period, starts, ends, apsPlanId, notInvoiced);
        return apsOrderService.findAll(request).stream().map(ApsOrder::toApsOrderInfo).toList();
    }

    /**
     * {@code GET  /aps-orders/batch/orders} : create the missing orders of a period.
     *
     * @param period the period (YYYYMM).
     * @param customerId the customer whose plans are ordered, all customers of the agency by default.
     * @param contract the contract of the plan that is ordered, all plans by default.
     * @return the new and existing orders, or status {@code 400 (Bad Request)} if the period is not valid.
     */
    @GetMapping("/batch/orders")
    public List<ApsOrderInfo> batchOrders(
        @RequestParam Integer period,
        @RequestParam(required = false) Long customerId,
        @RequestParam(required = false) String contract
    ) {
        ApsOrderBatchRequest request = new ApsOrderBatchRequest(period, customerId, contract);
        log.info("REST request to generate ApsOrders in batch : {}", request);
        validatePeriod(period);
        return apsOrderService.batchOrders(request);
    }

    /**
     * {@code GET  /aps-orders/batch/invoices} : create the missing invoices of a period.
     *
     * @param period the period (YYYYMM).
     * @param customerId the customer whose orders are invoiced, all customers of the agency by default.
     * @param contract the contract of the plan whose orders are invoiced, all plans by default.
     * @return the invoiced orders, or status {@code 400 (Bad Request)} if the period is not valid.
     */
    @GetMapping("/batch/invoices")
    public List<ApsOrderInfo> batchInvoices(
        @RequestParam Integer period,
        @RequestParam(required = false) Long customerId,
        @RequestParam(required = false) String contract
    ) {
        ApsOrderBatchRequest request = new ApsOrderBatchRequest(period, customerId, contract);
        log.info("REST request to generate Invoices in batch : {}", request);
        validatePeriod(period);
        return invoiceService.batchInvoices(request);
    }

    private void validatePeriod(Integer period) {
        if (!PeriodUtils.isValid(period)) {
            throw new BadRequestAlertException("The period must be a valid month (YYYYMM)", ENTITY_NAME, "periodinvalid");
        }
    }

    /**
     * {@code GET  /aps-orders/next-period} : get the period (YYYYMM) of the next individual order of a plan.
     *
     * @param apsPlanId the id of the plan.
     * @return the period, or status {@code 400 (Bad Request)} if the plan does not exist.
     */
    @GetMapping("/next-period")
    public Integer getNextPeriod(@RequestParam Long apsPlanId) {
        log.debug("REST request to get the next period of ApsPlan : {}", apsPlanId);
        return apsOrderService.getNextPeriod(apsPlanId);
    }

    /**
     * {@code GET  /aps-orders/:id} : get the "id" apsOrder.
     *
     * @param id the id of the apsOrder to retrieve.
     * @return the {@link ResponseEntity} with status {@code 200 (OK)} and with body the apsOrder, or with status {@code 404 (Not Found)}.
     */
    @GetMapping("/{id}")
    public ResponseEntity<ApsOrder> getApsOrder(@PathVariable("id") Long id) {
        log.debug("REST request to get ApsOrder : {}", id);
        Optional<ApsOrder> apsOrder = apsOrderService.findById(id);
        return ResponseUtil.wrapOrNotFound(apsOrder);
    }

    @GetMapping("/{id}/download/invoice")
    public ResponseEntity<byte[]> downloadInvoice(@PathVariable("id") Long id) {
        log.debug("REST request to get download Invoice : {}", id);
        Invoice invoice = invoiceRepository.findByApsOrderId(id).orElseThrow(() -> new RuntimeException("Invalid invoice id"));
        Agency agency = agencyRepository.getReferenceById(userService.getCurrentAgencyId());
        Customer customer = customerRepository.getReferenceById(invoice.getCustomerId());
        Contact contact = contactRepository.findByCustomerAndType(customer.getId(), ContactType.PRIMARY).orElseThrow(RuntimeException::new);
        byte[] pdfBytes = invoicePdfService.generatePdfInvoice(agency, customer, contact, invoice);
        String filename = invoice.getNumber() + ".pdf";

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_PDF);
        headers.setContentDispositionFormData("attachment", filename);
        headers.setContentLength(pdfBytes.length);

        return new ResponseEntity<>(pdfBytes, headers, HttpStatus.OK);
    }

    /**
     * {@code DELETE  /aps-orders/:id} : delete the "id" apsOrder.
     *
     * @param id the id of the apsOrder to delete.
     * @return the {@link ResponseEntity} with status {@code 204 (NO_CONTENT)}.
     */
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteApsOrder(@PathVariable("id") Long id) {
        log.debug("REST request to delete ApsOrder : {}", id);
        apsOrderService.deleteById(id);
        return ResponseEntity
            .noContent()
            .headers(HeaderUtil.createEntityDeletionAlert(applicationName, false, ENTITY_NAME, id.toString()))
            .build();
    }

    @PostMapping("/import/members")
    public ResponseEntity<?> createBulkMembership(@RequestParam Long apsOrderId, @RequestParam MultipartFile file) {
        log.debug("REST request to import ApsMembership file : {}", file.getOriginalFilename());
        int count = apsMembershipService.importMembers(apsOrderId, file);
        log.info("batch imported {} apsMemberships for apsOrder {} from file {}", count, apsOrderId, file.getOriginalFilename());
        return ResponseEntity.ok(Map.of("count", count, "filename", String.valueOf(file.getOriginalFilename())));
    }
}
