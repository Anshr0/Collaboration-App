package com.example.Collaboration.App.repository;

import com.example.Collaboration.App.entity.ChatMessage;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ChatMessageRepository extends JpaRepository<ChatMessage, Long> {

    List<ChatMessage> findAllByWorkspaceId(Long workspaceId);
    
    List<ChatMessage> findByWorkspaceId(Long workspaceId);
}