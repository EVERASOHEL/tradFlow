package com.tradflow.accounting.settings.repository;

import com.tradflow.accounting.settings.entity.GlobalSettings;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.UUID;

@Repository
public interface GlobalSettingsRepository extends JpaRepository<GlobalSettings, UUID> {

    Optional<GlobalSettings> findBySettingKey(String settingKey);
}
