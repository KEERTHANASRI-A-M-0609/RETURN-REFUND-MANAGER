package com.example.returnrefundmanager.controller;

import com.example.returnrefundmanager.model.Customer;
import com.example.returnrefundmanager.model.ReturnRequest;
import com.example.returnrefundmanager.repository.CustomerRepository;
import com.example.returnrefundmanager.repository.ReturnRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/returns")
@CrossOrigin(origins = "*")
public class ReturnController {

    @Autowired
    private CustomerRepository customerRepo;

    @Autowired
    private ReturnRepository returnRepo;

    // ==================== DASHBOARD & STATS ====================
    @GetMapping("/dashboard/stats")
    public Map<String, Object> getDashboardStats() {
        Map<String, Object> stats = new HashMap<>();

        long totalCustomers = customerRepo.count();
        long totalRequests = returnRepo.count();
        long pendingRequests = returnRepo.countByStatus("Pending");
        long approvedRequests = returnRepo.countByStatus("Approved");
        long refundedRequests = returnRepo.countByStatus("Refunded");

        stats.put("totalCustomers", totalCustomers);
        stats.put("totalRequests", totalRequests);
        stats.put("pendingRequests", pendingRequests);
        stats.put("approvedRequests", approvedRequests);
        stats.put("refundedRequests", refundedRequests);

        return stats;
    }

    // ==================== CUSTOMER ENDPOINTS ====================

    @GetMapping("/customers")
    public List<Customer> getAllCustomers() {
        return customerRepo.findAll();
    }

    @GetMapping("/customers/{id}")
    public ResponseEntity<Customer> getCustomerById(@PathVariable Long id) {
        Optional<Customer> customer = customerRepo.findById(id);
        return customer.map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping("/customers")
    public ResponseEntity<?> createCustomer(@RequestBody Customer customer) {
        try {
            System.out.println("📥 Creating customer: " + customer);

            // Validation
            if (customer.getName() == null || customer.getName().trim().isEmpty()) {
                return ResponseEntity.badRequest().body("Customer name is required");
            }
            if (customer.getEmail() == null || customer.getEmail().trim().isEmpty()) {
                return ResponseEntity.badRequest().body("Customer email is required");
            }

            // Clean data
            customer.setName(customer.getName().trim());
            customer.setEmail(customer.getEmail().trim());

            Customer savedCustomer = customerRepo.save(customer);
            System.out.println("✅ Customer created: " + savedCustomer);

            return ResponseEntity.ok(savedCustomer);

        } catch (Exception e) {
            System.out.println("❌ Error creating customer: " + e.getMessage());
            e.printStackTrace();
            return ResponseEntity.badRequest().body("Error creating customer: " + e.getMessage());
        }
    }

    @PutMapping("/customers/{id}")
    public ResponseEntity<?> updateCustomer(@PathVariable Long id, @RequestBody Customer customer) {
        try {
            System.out.println("📥 Updating customer ID " + id + ": " + customer);

            // Check if customer exists
            if (!customerRepo.existsById(id)) {
                return ResponseEntity.notFound().build();
            }

            // Validation
            if (customer.getName() == null || customer.getName().trim().isEmpty()) {
                return ResponseEntity.badRequest().body("Customer name is required");
            }
            if (customer.getEmail() == null || customer.getEmail().trim().isEmpty()) {
                return ResponseEntity.badRequest().body("Customer email is required");
            }

            // Clean data
            customer.setId(id);
            customer.setName(customer.getName().trim());
            customer.setEmail(customer.getEmail().trim());

            Customer updatedCustomer = customerRepo.save(customer);
            System.out.println("✅ Customer updated: " + updatedCustomer);

            return ResponseEntity.ok(updatedCustomer);

        } catch (Exception e) {
            System.out.println("❌ Error updating customer: " + e.getMessage());
            e.printStackTrace();
            return ResponseEntity.badRequest().body("Error updating customer: " + e.getMessage());
        }
    }

    @DeleteMapping("/customers/{id}")
    public ResponseEntity<?> deleteCustomer(@PathVariable Long id) {
        try {
            System.out.println("🗑 Deleting customer ID: " + id);

            // Check if customer exists
            Optional<Customer> customer = customerRepo.findById(id);
            if (!customer.isPresent()) {
                return ResponseEntity.notFound().build();
            }

            // Check if customer has return requests
            List<ReturnRequest> customerRequests = returnRepo.findAll().stream()
                    .filter(request -> request.getCustomer() != null && request.getCustomer().getId().equals(id))
                    .collect(Collectors.toList());

            if (!customerRequests.isEmpty()) {
                Map<String, Object> response = new HashMap<>();
                response.put("error", "Cannot delete customer with existing return requests");
                response.put("message", "This customer has " + customerRequests.size() + " return request(s). Please delete the requests first.");
                response.put("requestCount", customerRequests.size());
                return ResponseEntity.badRequest().body(response);
            }

            customerRepo.deleteById(id);

            Map<String, String> response = new HashMap<>();
            response.put("message", "Customer deleted successfully");
            response.put("deletedId", id.toString());

            System.out.println("✅ Customer deleted: " + id);
            return ResponseEntity.ok(response);

        } catch (Exception e) {
            System.out.println("❌ Error deleting customer: " + e.getMessage());
            e.printStackTrace();
            return ResponseEntity.badRequest().body("Error deleting customer: " + e.getMessage());
        }
    }

    @GetMapping("/customers/search")
    public List<Customer> searchCustomers(@RequestParam String query) {
        return customerRepo.findByNameContainingIgnoreCaseOrEmailContainingIgnoreCase(query, query);
    }

    // ==================== RETURN REQUEST ENDPOINTS ====================

    @GetMapping("/requests")
    public List<ReturnRequest> getAllReturnRequests() {
        return returnRepo.findAll();
    }

    @GetMapping("/requests/{id}")
    public ResponseEntity<ReturnRequest> getReturnRequestById(@PathVariable Long id) {
        Optional<ReturnRequest> request = returnRepo.findById(id);
        return request.map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping("/requests")
    public ResponseEntity<?> createReturnRequest(@RequestBody ReturnRequest request) {
        try {
            System.out.println("📥 Creating return request: " + request);

            // Validation
            if (request.getProductName() == null || request.getProductName().trim().isEmpty()) {
                return ResponseEntity.badRequest().body("Product name is required");
            }
            if (request.getReason() == null || request.getReason().trim().isEmpty()) {
                return ResponseEntity.badRequest().body("Reason is required");
            }
            if (request.getCustomer() == null || request.getCustomer().getId() == null) {
                return ResponseEntity.badRequest().body("Customer is required");
            }

            // Verify customer exists
            Optional<Customer> customer = customerRepo.findById(request.getCustomer().getId());
            if (!customer.isPresent()) {
                return ResponseEntity.badRequest().body("Customer not found");
            }

            // Set default status if not provided
            if (request.getStatus() == null) {
                request.setStatus("Pending");
            }

            request.setCustomer(customer.get());
            ReturnRequest savedRequest = returnRepo.save(request);
            System.out.println("✅ Return request created: " + savedRequest);

            return ResponseEntity.ok(savedRequest);

        } catch (Exception e) {
            System.out.println("❌ Error creating return request: " + e.getMessage());
            e.printStackTrace();
            return ResponseEntity.badRequest().body("Error creating return request: " + e.getMessage());
        }
    }

    @PutMapping("/requests/{id}")
    public ResponseEntity<?> updateReturnRequest(@PathVariable Long id, @RequestBody ReturnRequest request) {
        try {
            System.out.println("📥 Updating return request ID " + id + ": " + request);

            // Check if request exists
            if (!returnRepo.existsById(id)) {
                return ResponseEntity.notFound().build();
            }

            // Validation
            if (request.getProductName() == null || request.getProductName().trim().isEmpty()) {
                return ResponseEntity.badRequest().body("Product name is required");
            }
            if (request.getReason() == null || request.getReason().trim().isEmpty()) {
                return ResponseEntity.badRequest().body("Reason is required");
            }

            request.setId(id);

            // If customer is being updated, verify it exists
            if (request.getCustomer() != null && request.getCustomer().getId() != null) {
                Optional<Customer> customer = customerRepo.findById(request.getCustomer().getId());
                if (!customer.isPresent()) {
                    return ResponseEntity.badRequest().body("Customer not found");
                }
                request.setCustomer(customer.get());
            }

            ReturnRequest updatedRequest = returnRepo.save(request);
            System.out.println("✅ Return request updated: " + updatedRequest);

            return ResponseEntity.ok(updatedRequest);

        } catch (Exception e) {
            System.out.println("❌ Error updating return request: " + e.getMessage());
            e.printStackTrace();
            return ResponseEntity.badRequest().body("Error updating return request: " + e.getMessage());
        }
    }

    @DeleteMapping("/requests/{id}")
    public ResponseEntity<?> deleteReturnRequest(@PathVariable Long id) {
        try {
            System.out.println("🗑 Deleting return request ID: " + id);

            // Check if request exists
            if (!returnRepo.existsById(id)) {
                return ResponseEntity.notFound().build();
            }

            returnRepo.deleteById(id);

            Map<String, String> response = new HashMap<>();
            response.put("message", "Return request deleted successfully");
            response.put("deletedId", id.toString());

            System.out.println("✅ Return request deleted: " + id);
            return ResponseEntity.ok(response);

        } catch (Exception e) {
            System.out.println("❌ Error deleting return request: " + e.getMessage());
            e.printStackTrace();
            return ResponseEntity.badRequest().body("Error deleting return request: " + e.getMessage());
        }
    }

    @GetMapping("/requests/search")
    public List<ReturnRequest> searchReturnRequests(@RequestParam String query) {
        return returnRepo.findByProductNameContainingIgnoreCaseOrReasonContainingIgnoreCase(query, query);
    }

    @GetMapping("/requests/status/{status}")
    public List<ReturnRequest> getReturnRequestsByStatus(@PathVariable String status) {
        return returnRepo.findByStatus(status);
    }

    @GetMapping("/requests/customer/{customerId}")
    public List<ReturnRequest> getReturnRequestsByCustomer(@PathVariable Long customerId) {
        return returnRepo.findByCustomerId(customerId);
    }

    // ==================== HEALTH CHECK ====================
    @GetMapping("/health")
    public Map<String, String> healthCheck() {
        Map<String, String> status = new HashMap<>();
        status.put("status", "UP");
        status.put("message", "Return & Refund Manager is running successfully");
        return status;
    }

    // Home endpoint
    @GetMapping("/")
    public String home() {
        return "Return & Refund Manager is running successfully!";
    }
}