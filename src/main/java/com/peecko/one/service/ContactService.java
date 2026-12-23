package com.peecko.one.service;

import com.peecko.one.domain.Contact;
import com.peecko.one.repository.ContactRepository;
import com.peecko.one.web.rest.errors.BadRequestAlertException;
import java.time.Instant;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import org.springframework.stereotype.Service;

@Service
public class ContactService {

    private final UserService userService;

    private final ContactRepository contactRepository;

    private final CustomerService customerService;

    public ContactService(UserService userService, ContactRepository contactRepository, CustomerService customerService) {
        this.userService = userService;
        this.contactRepository = contactRepository;
        this.customerService = customerService;
    }

    public Optional<Contact> loadById(Long id) {
        return contactRepository.loadById(id, userService.getCurrentAgencyId());
    }

    /** Whether the current user's agency has no contact with this id. */
    public boolean notFound(Long id) {
        return !contactRepository.existsInAgency(id, userService.getCurrentAgencyId());
    }

    private void validateCustomer(Contact contact) {
        if (contact.getCustomer() == null || customerService.notFound(contact.getCustomer().getId())) {
            throw new BadRequestAlertException("Customer not found", "contact", "customernotfound");
        }
    }

    public Contact create(Contact contact) {
        validateCustomer(contact);
        contact.setCreated(Instant.now());
        return contactRepository.save(contact);
    }

    public Contact update(Contact contact) {
        validateCustomer(contact);
        contact.setUpdated(Instant.now());
        return contactRepository.save(contact);
    }

    public void delete(Long id) {
        if (!notFound(id)) {
            contactRepository.deleteById(id);
        }
    }

    /**
     * Contacts of one customer, limited to customers of the current user's agency.
     */
    public List<Contact> getContactsByCustomer(Long customerId) {
        return contactRepository.getContactsByCustomer(customerId, userService.getCurrentAgencyId());
    }

    /**
     * Contacts of the customer with the given code, or of all customers when the code is null, limited to customers of
     * the current user's agency.
     */
    public List<Contact> getContactsByCode(String customerCode) {
        Long agencyId = userService.getCurrentAgencyId();
        if (Objects.nonNull(customerCode)) {
            return contactRepository.getContactsByCustomerCode(customerCode, agencyId);
        } else {
            return contactRepository.getContactsByAgency(agencyId);
        }
    }

    public Optional<Contact> partialUpdateContact(Contact contact) {
        return loadById(contact.getId())
            .map(existingContact -> {
                if (contact.getType() != null) {
                    existingContact.setType(contact.getType());
                }
                if (contact.getName() != null) {
                    existingContact.setName(contact.getName());
                }
                if (contact.getLine1() != null) {
                    existingContact.setLine1(contact.getLine1());
                }
                if (contact.getLine2() != null) {
                    existingContact.setLine2(contact.getLine2());
                }
                if (contact.getZip() != null) {
                    existingContact.setZip(contact.getZip());
                }
                if (contact.getCity() != null) {
                    existingContact.setCity(contact.getCity());
                }
                if (contact.getCountry() != null) {
                    existingContact.setCountry(contact.getCountry());
                }
                if (contact.getEmail() != null) {
                    existingContact.setEmail(contact.getEmail());
                }
                if (contact.getPhone() != null) {
                    existingContact.setPhone(contact.getPhone());
                }
                if (contact.getNotes() != null) {
                    existingContact.setNotes(contact.getNotes());
                }
                if (contact.getCreated() != null) {
                    existingContact.setCreated(contact.getCreated());
                }
                if (contact.getUpdated() != null) {
                    existingContact.setUpdated(contact.getUpdated());
                }

                return existingContact;
            })
            .map(contactRepository::save);
    }
}
