package com.example.returnrefundmanager.model;

import jakarta.persistence.*;

@Entity
@Table(name = "return_request")
public class ReturnRequest {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String productName;
    private String reason;
    private String status = "Pending";

    @ManyToOne
    @JoinColumn(name = "customer_id")
    private Customer customer;

    // Constructors
    public ReturnRequest() {}

    public ReturnRequest(String productName, String reason, String status, Customer customer) {
        this.productName = productName;
        this.reason = reason;
        this.status = status;
        this.customer = customer;
    }

    // Getters & Setters
    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getProductName() { return productName; }
    public void setProductName(String productName) { this.productName = productName; }
    public String getReason() { return reason; }
    public void setReason(String reason) { this.reason = reason; }
    public Customer getCustomer() { return customer; }
    public void setCustomer(Customer customer) { this.customer = customer; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    @Override
    public String toString() {
        return "ReturnRequest{" +
                "id=" + id +
                ", productName='" + productName + '\'' +
                ", reason='" + reason + '\'' +
                ", status='" + status + '\'' +
                ", customer=" + (customer != null ? customer.getName() : "null") +
                '}';
    }
}