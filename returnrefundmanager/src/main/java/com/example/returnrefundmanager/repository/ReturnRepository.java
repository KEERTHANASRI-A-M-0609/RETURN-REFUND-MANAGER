package com.example.returnrefundmanager.repository;

import com.example.returnrefundmanager.model.ReturnRequest;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface ReturnRepository extends JpaRepository<ReturnRequest, Long> {

    // Find requests by status
    List<ReturnRequest> findByStatus(String status);

    // Find requests by customer
    List<ReturnRequest> findByCustomerId(Long customerId);

    // Search requests by product name or reason
    List<ReturnRequest> findByProductNameContainingIgnoreCaseOrReasonContainingIgnoreCase(String productName, String reason);

    // Count requests by status
    long countByStatus(String status);
}