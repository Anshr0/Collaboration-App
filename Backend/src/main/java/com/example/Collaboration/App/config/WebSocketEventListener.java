package com.example.Collaboration.App.config;

import com.example.Collaboration.App.entity.WorkspaceMember;
import com.example.Collaboration.App.repository.WorkspaceMemberRepository;
import org.springframework.context.event.EventListener;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.messaging.SessionConnectedEvent;
import org.springframework.web.socket.messaging.SessionDisconnectEvent;

@Component
public class WebSocketEventListener {

    private final WorkspaceMemberRepository workspaceMemberRepository;
    private final SimpMessagingTemplate messagingTemplate;

    public WebSocketEventListener(WorkspaceMemberRepository workspaceMemberRepository, SimpMessagingTemplate messagingTemplate) {
        this.workspaceMemberRepository = workspaceMemberRepository;
        this.messagingTemplate = messagingTemplate;
    }

    @EventListener
    public void handleWebSocketDisconnectListener(SessionDisconnectEvent event) {
        StompHeaderAccessor headerAccessor = StompHeaderAccessor.wrap(event.getMessage());
        WorkspaceMember workspaceMember = (WorkspaceMember) headerAccessor.getSessionAttributes().get("workspaceMember");
        Long workspaceId = (Long) headerAccessor.getSessionAttributes().get("workspaceId");
        
        if (workspaceMember != null && workspaceId != null) {
            try {
                // Update online status
                workspaceMember.setOnline(false);
                workspaceMemberRepository.save(workspaceMember);
                
                // Notify other members that user left
                String leaveMessage = workspaceMember.getUser().getFirstName() + " left the chat";
                messagingTemplate.convertAndSend("/topic/workspace/" + workspaceId + "/status", leaveMessage);
            } catch (Exception e) {
                // Log error but don't throw - disconnect events should not fail
                System.err.println("Error handling WebSocket disconnect: " + e.getMessage());
            }
        }
    }
}
