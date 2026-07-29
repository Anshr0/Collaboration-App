package com.example.Collaboration.App.repository;

import com.example.Collaboration.App.entity.Invitation;
import com.example.Collaboration.App.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface InvitationRepository extends JpaRepository<Invitation, Long> {

    List<Invitation> findInvitationsByInvitedUser(User invitedUser);
    
    List<Invitation> findByWorkspaceId(Long workspaceId);
}