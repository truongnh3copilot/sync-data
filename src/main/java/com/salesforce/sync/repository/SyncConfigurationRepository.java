package com.salesforce.sync.repository;

import com.salesforce.sync.entity.SyncConfiguration;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface SyncConfigurationRepository extends JpaRepository<SyncConfiguration, Long> {
    Optional<SyncConfiguration> findByName(String name);

    List<SyncConfiguration> findAllByEnabled(Boolean enabled);

    List<SyncConfiguration> findAllByStatus(SyncConfiguration.SyncStatus status);

    Page<SyncConfiguration> findAll(Pageable pageable);
}
