package com.example.Collaboration.App.repository;

import com.example.Collaboration.App.entity.WorkspaceMember;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface WorkspaceMemberRepository extends JpaRepository<WorkspaceMember, Long> {

//    List<WorkspaceMember> findAllByWorkspaceId(Long id);

    List<WorkspaceMember> findWorkspaceMembersByWorkspaceId(Long workspaceId);

    List<WorkspaceMember> findByUserId(Long userId);

    Optional<WorkspaceMember> findWorkspaceMemberByWorkspaceIdAndUserId(Long workspaceId, Long userId);

    void deleteWorkspaceMemberByWorkspaceIdAndUserId(Long workspaceId, Long userId);

}