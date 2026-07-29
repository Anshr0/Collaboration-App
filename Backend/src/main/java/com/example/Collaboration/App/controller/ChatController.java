package com.example.Collaboration.App.controller;

import com.example.Collaboration.App.dto.ChatMessageDto;
import com.example.Collaboration.App.entity.ChatMessage;
import com.example.Collaboration.App.entity.User;
import com.example.Collaboration.App.entity.Workspace;
import com.example.Collaboration.App.entity.WorkspaceMember;
import com.example.Collaboration.App.service.ChatService;
import com.example.Collaboration.App.service.WorkspaceService;
import com.example.Collaboration.App.service.AuthenticationService;
import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.simp.SimpMessageHeaderAccessor;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.security.Principal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.stream.Collectors;

@RestController
public class ChatController {

    private final ChatService chatService;
    private final WorkspaceService workspaceService;
    private final AuthenticationService authenticationService;
    private final SimpMessagingTemplate messagingTemplate;

    public ChatController(ChatService chatService, WorkspaceService workspaceService, 
                         AuthenticationService authenticationService, SimpMessagingTemplate messagingTemplate) {
        this.chatService = chatService;
        this.workspaceService = workspaceService;
        this.authenticationService = authenticationService;
        this.messagingTemplate = messagingTemplate;
    }

    @MessageMapping("/chat/{workspaceId}/sendMessage")
    public void sendMessage(@DestinationVariable Long workspaceId, @Payload ChatMessageDto messageDto, Principal principal) {
        try {
            
            if (principal == null) {
                System.out.println("No authenticated user found");
                return;
            }
            
            // Get authenticated user
            User currentUser = authenticationService.getCurrentUserByUsername(principal.getName());
            
            // Verify user is a member of the workspace
            WorkspaceMember member = workspaceService.getWorkspaceMemberOrNull(workspaceId, currentUser.getId());
            if (member == null) {
                throw new RuntimeException("User is not a member of this workspace");
            }

            // Create and save chat message
            Workspace workspace = workspaceService.getWorkspaceByIdRequired(workspaceId);
            ChatMessage chatMessage = new ChatMessage(workspace, member, messageDto.getContent());
            chatMessage.setWorkspace(workspace);
            chatMessage.setSender(member);
            chatMessage.setContent(messageDto.getContent());
            chatMessage.setSentAt(LocalDateTime.now());

            ChatMessage savedMessage = chatService.saveChatMessage(chatMessage);

            // Create response DTO
            ChatMessageDto responseDto = new ChatMessageDto();
            responseDto.setId(savedMessage.getId());
            responseDto.setWorkspaceId(workspaceId);
            responseDto.setSenderId(member.getUser().getId());
            responseDto.setContent(savedMessage.getContent());
            responseDto.setSenderUsername(member.getUser().getUsername());
            responseDto.setSenderFirstName(member.getUser().getFirstName());
            responseDto.setSenderLastName(member.getUser().getLastName());
            responseDto.setSentAt(savedMessage.getSentAt());

            // Send to all members of the workspace
            messagingTemplate.convertAndSend("/topic/workspace/" + workspaceId + "/messages", responseDto);
            System.out.println("Message sent successfully");

        } catch (Exception e) {
            // Send error message back to sender
            messagingTemplate.convertAndSendToUser(principal.getName(), "/queue/errors", 
                "Failed to send message: " + e.getMessage());
        }
    }

    @GetMapping("/api/v1/workspaces/{workspaceId}/messages")
    public List<ChatMessageDto> getChatMessages(@PathVariable Long workspaceId, Authentication authentication) {
        // Verify user has access to this workspace
        User currentUser = authenticationService.getCurrentUserByUsername(authentication.getName());
        WorkspaceMember member = workspaceService.getWorkspaceMemberOrNull(workspaceId, currentUser.getId());
        
        if (member == null) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied: User is not a member of this workspace");
        }

        List<ChatMessage> messages = chatService.getAllMessagesInWorkspace(workspaceId);
        
        return messages.stream().map(message -> {
            ChatMessageDto dto = new ChatMessageDto();
            dto.setId(message.getId());
            dto.setWorkspaceId(workspaceId);
            dto.setSenderId(message.getSender().getUser().getId());
            dto.setContent(message.getContent());
            dto.setSenderUsername(message.getSender().getUser().getUsername());
            dto.setSenderFirstName(message.getSender().getUser().getFirstName());
            dto.setSenderLastName(message.getSender().getUser().getLastName());
            dto.setSentAt(message.getSentAt());
            return dto;
        }).collect(Collectors.toList());
    }

    @MessageMapping("/chat/{workspaceId}/join")
    public void joinWorkspace(@DestinationVariable Long workspaceId, Principal principal, SimpMessageHeaderAccessor headerAccessor) {
        try {
            // Get authenticated user and verify workspace membership
            User currentUser = authenticationService.getCurrentUserByUsername(principal.getName());
            WorkspaceMember member = workspaceService.getWorkspaceMemberOrNull(workspaceId, currentUser.getId());
            
            if (member != null) {
                // Store workspace member in session for online status tracking
                headerAccessor.getSessionAttributes().put("workspaceMember", member);
                headerAccessor.getSessionAttributes().put("workspaceId", workspaceId);
                
                // Update online status
                member.setOnline(true);
                workspaceService.updateWorkspaceMember(member);
                
                // Notify other members that user joined
                ChatMessageDto joinMessage = new ChatMessageDto();
                joinMessage.setWorkspaceId(workspaceId);
                joinMessage.setSenderId(currentUser.getId());
                joinMessage.setSenderUsername(currentUser.getUsername());
                joinMessage.setSenderFirstName(currentUser.getFirstName());
                joinMessage.setSenderLastName(currentUser.getLastName());
                joinMessage.setContent(currentUser.getFirstName() + " joined the chat");
                joinMessage.setSentAt(LocalDateTime.now());
                
                messagingTemplate.convertAndSend("/topic/workspace/" + workspaceId + "/status", joinMessage);
            }
        } catch (Exception e) {
            messagingTemplate.convertAndSendToUser(principal.getName(), "/queue/errors", 
                "Failed to join workspace chat: " + e.getMessage());
        }
    }
}