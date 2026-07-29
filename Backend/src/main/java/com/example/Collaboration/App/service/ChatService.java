package com.example.Collaboration.App.service;

import com.example.Collaboration.App.entity.ChatMessage;
import com.example.Collaboration.App.repository.ChatMessageRepository;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class ChatService {

    private final ChatMessageRepository chatMessageRepository;

    public ChatService(ChatMessageRepository chatMessageRepository) {
        this.chatMessageRepository = chatMessageRepository;
    }

    public List<ChatMessage> getAllMessagesInWorkspace(Long workspaceId) {
        return chatMessageRepository.findAllByWorkspaceId(workspaceId);
    }

    public ChatMessage saveChatMessage(ChatMessage chatMessage) {
        return chatMessageRepository.save(chatMessage);
    }
}
