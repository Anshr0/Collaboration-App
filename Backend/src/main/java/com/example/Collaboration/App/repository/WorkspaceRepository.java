package com.example.Collaboration.App.repository;

import com.example.Collaboration.App.entity.User;
import com.example.Collaboration.App.entity.Workspace;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface WorkspaceRepository extends JpaRepository<Workspace, Long> {

    List<Workspace> findByOwnerIdOrderByUpdatedAtDesc(Long id);
}