package com.tradflow.accounting.purchase.service;

import com.tradflow.accounting.common.exception.DuplicateResourceException;
import com.tradflow.accounting.common.exception.ResourceNotFoundException;
import com.tradflow.accounting.company.entity.Company;
import com.tradflow.accounting.company.repository.CompanyRepository;
import com.tradflow.accounting.purchase.dto.ImportDtos.*;
import com.tradflow.accounting.purchase.entity.ImportShipment;
import com.tradflow.accounting.purchase.entity.Party;
import com.tradflow.accounting.purchase.repository.ImportRepository;
import com.tradflow.accounting.purchase.repository.PartyRepository;
import com.tradflow.accounting.user.entity.User;
import jakarta.persistence.criteria.Predicate;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ImportService {

    private final ImportRepository importRepository;
    private final CompanyRepository companyRepository;
    private final PartyRepository partyRepository;

    @Transactional(readOnly = true)
    public Page<ImportResponse> getPage(UUID companyId, String search, String status, Pageable pageable) {
        return getPage(companyId, search, status, null, pageable);
    }

    @Transactional(readOnly = true)
    public Page<ImportResponse> getPage(UUID companyId, String search, String status, String shipmentMode, Pageable pageable) {
        Specification<ImportShipment> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();

            if (companyId != null) {
                predicates.add(cb.equal(root.get("company").get("id"), companyId));
            }

            if (status != null && !status.trim().isEmpty()) {
                predicates.add(cb.equal(cb.upper(root.get("status")), status.trim().toUpperCase()));
            }

            if (shipmentMode != null && !shipmentMode.trim().isEmpty()) {
                predicates.add(cb.equal(cb.upper(root.get("shipmentMode")), shipmentMode.trim().toUpperCase()));
            }

            if (search != null && !search.trim().isEmpty()) {
                String pattern = "%" + search.trim().toLowerCase() + "%";
                Predicate numMatch = cb.like(cb.lower(root.get("importNumber")), pattern);
                Predicate remarksMatch = cb.like(cb.lower(root.get("remarks")), pattern);
                Predicate containerMatch = cb.like(cb.lower(root.get("containerNumber")), pattern);
                Predicate blMatch = cb.like(cb.lower(root.get("blNumber")), pattern);
                Predicate supplierMatch = cb.like(cb.lower(root.get("supplier").get("partyName")), pattern);
                predicates.add(cb.or(numMatch, remarksMatch, containerMatch, blMatch, supplierMatch));
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };

        return importRepository.findAll(spec, pageable).map(this::toResponse);
    }

    @Transactional(readOnly = true)
    public ImportResponse getById(UUID id) {
        return toResponse(importRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Import shipment not found: " + id)));
    }

    @Transactional
    public ImportResponse create(ImportCreateRequest request, User currentUser) {
        Company company = companyRepository.findById(request.getCompanyId())
                .orElseThrow(() -> new ResourceNotFoundException("Company not found: " + request.getCompanyId()));

        if (importRepository.existsByCompanyIdAndImportNumberIgnoreCase(company.getId(), request.getImportNumber())) {
            throw new DuplicateResourceException("Import number already exists for company: " + request.getImportNumber());
        }

        Party supplier = null;
        if (request.getSupplierId() != null) {
            supplier = partyRepository.findById(request.getSupplierId())
                    .orElseThrow(() -> new ResourceNotFoundException("Supplier not found: " + request.getSupplierId()));
        }

        String mode = normalizeShipmentMode(request.getShipmentMode());
        boolean isFcl = "FCL".equals(mode);
        Integer containerCount = isFcl
                ? (request.getContainerCount() != null && request.getContainerCount() > 0 ? request.getContainerCount() : 1)
                : 0;
        String containerSize = isFcl
                ? (request.getContainerSize() != null && !request.getContainerSize().isBlank() ? request.getContainerSize().trim().toUpperCase() : "20FT")
                : null;

        BigDecimal totalRmb = request.getTotalRmb() != null ? request.getTotalRmb() : request.getRmbPrice();
        BigDecimal exchangeRate = request.getExchangeRate() != null ? request.getExchangeRate() : BigDecimal.ZERO;
        String agentFeeBasis = request.getAgentFeeBasis() != null && !request.getAgentFeeBasis().isBlank()
                ? request.getAgentFeeBasis().trim().toUpperCase()
                : "FLAT";
        BigDecimal agentRate = request.getAgentRate() != null ? request.getAgentRate() : request.getAgentRatePerRmb();
        BigDecimal advancePercentage = request.getAdvancePercentage() != null ? request.getAdvancePercentage() : new BigDecimal("30.00");

        ImportShipment shipment = ImportShipment.builder()
                .company(company)
                .importNumber(request.getImportNumber().trim().toUpperCase())
                .supplier(supplier)
                .orderDate(request.getOrderDate())
                .currencyCode(request.getCurrencyCode() != null ? request.getCurrencyCode() : "CNY")
                .shipmentMode(mode)
                .containerSize(containerSize)
                .containerCount(containerCount)
                .containerNumber(trimOrNull(request.getContainerNumber()))
                .blNumber(trimOrNull(request.getBlNumber()))
                .totalCbm(request.getTotalCbm())
                .totalWeightKg(request.getTotalWeightKg())
                .rmbPrice(request.getRmbPrice())
                .exchangeRate(exchangeRate)
                .totalRmb(totalRmb)
                .agentFeeBasis(agentFeeBasis)
                .agentRate(agentRate)
                .agentRatePerRmb(request.getAgentRatePerRmb() != null ? request.getAgentRatePerRmb() : ("PER_RMB".equals(agentFeeBasis) ? agentRate : null))
                .agentRatePerKg(request.getAgentRatePerKg() != null ? request.getAgentRatePerKg() : ("PER_KG".equals(agentFeeBasis) ? agentRate : null))
                .agentRatePerCbm(request.getAgentRatePerCbm() != null ? request.getAgentRatePerCbm() : ("PER_CBM".equals(agentFeeBasis) ? agentRate : null))
                .totalBoxes(request.getTotalBoxes() != null ? request.getTotalBoxes() : 0)
                .silverRate(request.getSilverRate())
                .copperRate(request.getCopperRate())
                .advancePercentage(advancePercentage)
                .productionReadyDate(request.getProductionReadyDate())
                .packingListDate(request.getPackingListDate())
                .goodsLoadingDate(request.getGoodsLoadingDate())
                .portArrivalDate(request.getPortArrivalDate())
                .warehouseArrivalDate(request.getWarehouseArrivalDate())
                .customsStatus(request.getCustomsStatus())
                .holdReason(request.getHoldReason())
                .transportationExpense(request.getTransportationExpense() != null ? request.getTransportationExpense() : BigDecimal.ZERO)
                .totalImportExpense(request.getTotalImportExpense() != null ? request.getTotalImportExpense() : BigDecimal.ZERO)
                .status(request.getStatus() != null ? request.getStatus().toUpperCase() : "ORDERED")
                .remarks(request.getRemarks())
                .createdBy(currentUser)
                .build();

        recomputeFinancials(
                shipment,
                request.getTotalPurchaseValue(),
                request.getAgentCharges(),
                request.getAdvanceAmount(),
                request.getLandedCost()
        );

        return toResponse(importRepository.save(shipment));
    }

    @Transactional
    public ImportResponse updateStage(UUID id, ImportStageUpdateRequest request) {
        ImportShipment shipment = importRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Import shipment not found: " + id));

        if (request.getOrderDate() != null) shipment.setOrderDate(request.getOrderDate());
        if (request.getShipmentMode() != null && !request.getShipmentMode().isBlank()) {
            String mode = normalizeShipmentMode(request.getShipmentMode());
            shipment.setShipmentMode(mode);
            if ("LCL".equals(mode)) {
                shipment.setContainerCount(0);
                shipment.setContainerSize(null);
            } else if (shipment.getContainerCount() == null || shipment.getContainerCount() <= 0) {
                shipment.setContainerCount(1);
            }
        }
        if (request.getContainerSize() != null) {
            shipment.setContainerSize(trimOrNull(request.getContainerSize()));
        }
        if (request.getContainerCount() != null) {
            shipment.setContainerCount("FCL".equalsIgnoreCase(shipment.getShipmentMode())
                    ? Math.max(request.getContainerCount(), 1)
                    : Math.max(request.getContainerCount(), 0));
        }
        if (request.getContainerNumber() != null) shipment.setContainerNumber(trimOrNull(request.getContainerNumber()));
        if (request.getBlNumber() != null) shipment.setBlNumber(trimOrNull(request.getBlNumber()));
        if (request.getTotalCbm() != null) shipment.setTotalCbm(request.getTotalCbm());
        if (request.getTotalWeightKg() != null) shipment.setTotalWeightKg(request.getTotalWeightKg());

        if (request.getRmbPrice() != null) shipment.setRmbPrice(request.getRmbPrice());
        if (request.getExchangeRate() != null) shipment.setExchangeRate(request.getExchangeRate());
        if (request.getTotalRmb() != null) shipment.setTotalRmb(request.getTotalRmb());

        if (request.getAgentFeeBasis() != null) shipment.setAgentFeeBasis(request.getAgentFeeBasis().trim().toUpperCase());
        if (request.getAgentRate() != null) shipment.setAgentRate(request.getAgentRate());
        if (request.getAgentRatePerRmb() != null) shipment.setAgentRatePerRmb(request.getAgentRatePerRmb());
        if (request.getAgentRatePerKg() != null) shipment.setAgentRatePerKg(request.getAgentRatePerKg());
        if (request.getAgentRatePerCbm() != null) shipment.setAgentRatePerCbm(request.getAgentRatePerCbm());
        if (request.getTotalBoxes() != null) shipment.setTotalBoxes(request.getTotalBoxes());

        if (request.getSilverRate() != null) shipment.setSilverRate(request.getSilverRate());
        if (request.getCopperRate() != null) shipment.setCopperRate(request.getCopperRate());
        if (request.getAdvancePercentage() != null) shipment.setAdvancePercentage(request.getAdvancePercentage());

        if (request.getProductionReadyDate() != null) shipment.setProductionReadyDate(request.getProductionReadyDate());
        if (request.getPackingListDate() != null) shipment.setPackingListDate(request.getPackingListDate());
        if (request.getGoodsLoadingDate() != null) shipment.setGoodsLoadingDate(request.getGoodsLoadingDate());
        if (request.getPortArrivalDate() != null) shipment.setPortArrivalDate(request.getPortArrivalDate());
        if (request.getWarehouseArrivalDate() != null) shipment.setWarehouseArrivalDate(request.getWarehouseArrivalDate());

        if (request.getCustomsStatus() != null) shipment.setCustomsStatus(request.getCustomsStatus());
        if (request.getHoldReason() != null) shipment.setHoldReason(request.getHoldReason());
        if (request.getTransportationExpense() != null) shipment.setTransportationExpense(request.getTransportationExpense());
        if (request.getTotalImportExpense() != null) shipment.setTotalImportExpense(request.getTotalImportExpense());

        recomputeFinancials(
                shipment,
                request.getTotalPurchaseValue(),
                request.getAgentCharges(),
                request.getAdvanceAmount(),
                request.getLandedCost()
        );

        if (request.getStatus() != null) shipment.setStatus(request.getStatus().toUpperCase());
        if (request.getRemarks() != null) shipment.setRemarks(request.getRemarks());

        return toResponse(importRepository.save(shipment));
    }

    private String normalizeShipmentMode(String rawMode) {
        if (rawMode == null || rawMode.isBlank()) {
            return "LCL";
        }
        String normalized = rawMode.trim().toUpperCase();
        if (!"LCL".equals(normalized) && !"FCL".equals(normalized)) {
            throw new IllegalArgumentException("Unsupported shipment mode: " + rawMode + ". Allowed: LCL, FCL");
        }
        return normalized;
    }

    private String trimOrNull(String val) {
        if (val == null || val.isBlank()) return null;
        return val.trim();
    }

    private void recomputeFinancials(
            ImportShipment shipment,
            BigDecimal explicitPurchaseValue,
            BigDecimal explicitAgentCharges,
            BigDecimal explicitAdvanceAmount,
            BigDecimal explicitLandedCost
    ) {
        BigDecimal totalRmb = shipment.getTotalRmb();
        BigDecimal exchangeRate = shipment.getExchangeRate() != null ? shipment.getExchangeRate() : BigDecimal.ZERO;

        BigDecimal purchaseVal = explicitPurchaseValue;
        if ((purchaseVal == null || purchaseVal.compareTo(BigDecimal.ZERO) == 0)
                && totalRmb != null && exchangeRate.compareTo(BigDecimal.ZERO) > 0) {
            purchaseVal = totalRmb.multiply(exchangeRate).setScale(2, RoundingMode.HALF_UP);
        }
        if (purchaseVal == null) {
            purchaseVal = shipment.getTotalPurchaseValue() != null ? shipment.getTotalPurchaseValue() : BigDecimal.ZERO;
        }
        shipment.setTotalPurchaseValue(purchaseVal);

        BigDecimal agentCharges = explicitAgentCharges;
        String basis = shipment.getAgentFeeBasis() != null ? shipment.getAgentFeeBasis().toUpperCase() : "FLAT";
        BigDecimal rate = shipment.getAgentRate();
        if ((agentCharges == null || agentCharges.compareTo(BigDecimal.ZERO) == 0) && rate != null && rate.compareTo(BigDecimal.ZERO) > 0) {
            agentCharges = switch (basis) {
                case "PER_RMB" -> totalRmb != null ? totalRmb.multiply(rate).setScale(2, RoundingMode.HALF_UP) : BigDecimal.ZERO;
                case "PER_CBM" -> shipment.getTotalCbm() != null ? shipment.getTotalCbm().multiply(rate).setScale(2, RoundingMode.HALF_UP) : BigDecimal.ZERO;
                case "PER_KG" -> shipment.getTotalWeightKg() != null ? shipment.getTotalWeightKg().multiply(rate).setScale(2, RoundingMode.HALF_UP) : BigDecimal.ZERO;
                case "PER_CONTAINER" -> BigDecimal.valueOf(Math.max(shipment.getContainerCount() != null ? shipment.getContainerCount() : 1, 1))
                        .multiply(rate).setScale(2, RoundingMode.HALF_UP);
                default -> rate.setScale(2, RoundingMode.HALF_UP);
            };
        } else if (agentCharges == null && totalRmb != null && shipment.getAgentRatePerRmb() != null) {
            agentCharges = totalRmb.multiply(shipment.getAgentRatePerRmb()).setScale(2, RoundingMode.HALF_UP);
        }
        if (agentCharges == null) {
            agentCharges = shipment.getAgentCharges() != null ? shipment.getAgentCharges() : BigDecimal.ZERO;
        }
        shipment.setAgentCharges(agentCharges);

        BigDecimal advPct = shipment.getAdvancePercentage() != null ? shipment.getAdvancePercentage() : new BigDecimal("30.00");
        BigDecimal advAmt = explicitAdvanceAmount;
        if ((advAmt == null || advAmt.compareTo(BigDecimal.ZERO) == 0) && purchaseVal.compareTo(BigDecimal.ZERO) > 0) {
            advAmt = purchaseVal.multiply(advPct).divide(new BigDecimal("100"), 2, RoundingMode.HALF_UP);
        }
        if (advAmt == null) {
            advAmt = shipment.getAdvanceAmount() != null ? shipment.getAdvanceAmount() : BigDecimal.ZERO;
        }
        shipment.setAdvanceAmount(advAmt);

        BigDecimal transport = shipment.getTransportationExpense() != null ? shipment.getTransportationExpense() : BigDecimal.ZERO;
        BigDecimal expense = shipment.getTotalImportExpense() != null ? shipment.getTotalImportExpense() : BigDecimal.ZERO;
        if (explicitLandedCost != null && explicitLandedCost.compareTo(BigDecimal.ZERO) > 0) {
            shipment.setLandedCost(explicitLandedCost);
        } else {
            shipment.setLandedCost(purchaseVal.add(agentCharges).add(transport).add(expense));
        }
    }

    @Transactional
    public void delete(UUID id) {
        ImportShipment shipment = importRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Import shipment not found: " + id));
        importRepository.delete(shipment);
    }

    public ImportResponse toResponse(ImportShipment s) {
        return ImportResponse.builder()
                .id(s.getId())
                .companyId(s.getCompany() != null ? s.getCompany().getId() : null)
                .companyName(s.getCompany() != null ? s.getCompany().getCompanyName() : null)
                .importNumber(s.getImportNumber())
                .supplierId(s.getSupplier() != null ? s.getSupplier().getId() : null)
                .supplierName(s.getSupplier() != null ? s.getSupplier().getPartyName() : null)
                .supplierCountry(s.getSupplier() != null ? s.getSupplier().getCountry() : null)
                .orderDate(s.getOrderDate())
                .currencyCode(s.getCurrencyCode())
                .shipmentMode(s.getShipmentMode() != null ? s.getShipmentMode() : "LCL")
                .containerSize(s.getContainerSize())
                .containerCount(s.getContainerCount() != null ? s.getContainerCount() : 0)
                .containerNumber(s.getContainerNumber())
                .blNumber(s.getBlNumber())
                .totalCbm(s.getTotalCbm())
                .totalWeightKg(s.getTotalWeightKg())
                .rmbPrice(s.getRmbPrice())
                .exchangeRate(s.getExchangeRate())
                .totalRmb(s.getTotalRmb())
                .totalPurchaseValue(s.getTotalPurchaseValue())
                .agentFeeBasis(s.getAgentFeeBasis())
                .agentRate(s.getAgentRate())
                .agentRatePerRmb(s.getAgentRatePerRmb())
                .agentRatePerKg(s.getAgentRatePerKg())
                .agentRatePerCbm(s.getAgentRatePerCbm())
                .agentCharges(s.getAgentCharges())
                .totalBoxes(s.getTotalBoxes())
                .silverRate(s.getSilverRate())
                .copperRate(s.getCopperRate())
                .advancePercentage(s.getAdvancePercentage())
                .advanceAmount(s.getAdvanceAmount())
                .productionReadyDate(s.getProductionReadyDate())
                .packingListDate(s.getPackingListDate())
                .goodsLoadingDate(s.getGoodsLoadingDate())
                .portArrivalDate(s.getPortArrivalDate())
                .warehouseArrivalDate(s.getWarehouseArrivalDate())
                .customsStatus(s.getCustomsStatus())
                .holdReason(s.getHoldReason())
                .transportationExpense(s.getTransportationExpense())
                .totalImportExpense(s.getTotalImportExpense())
                .landedCost(s.getLandedCost())
                .status(s.getStatus())
                .remarks(s.getRemarks())
                .createdById(s.getCreatedBy() != null ? s.getCreatedBy().getId() : null)
                .createdByName(s.getCreatedBy() != null ? s.getCreatedBy().getFullName() : null)
                .createdAt(s.getCreatedAt() != null ? s.getCreatedAt().atZone(java.time.ZoneId.systemDefault()).toLocalDateTime() : null)
                .updatedAt(s.getUpdatedAt() != null ? s.getUpdatedAt().atZone(java.time.ZoneId.systemDefault()).toLocalDateTime() : null)
                .build();
    }
}

