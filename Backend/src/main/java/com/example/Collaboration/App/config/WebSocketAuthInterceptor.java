package com.example.Collaboration.App.config;

import com.example.Collaboration.App.service.JwtService;
import com.example.Collaboration.App.repository.TokenRepository;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.stereotype.Component;

@Component
public class WebSocketAuthInterceptor implements ChannelInterceptor {

    private final JwtService jwtService;
    private final UserDetailsService userDetailsService;
    private final TokenRepository tokenRepository;

    public WebSocketAuthInterceptor(JwtService jwtService, UserDetailsService userDetailsService, TokenRepository tokenRepository) {
        this.jwtService = jwtService;
        this.userDetailsService = userDetailsService;
        this.tokenRepository = tokenRepository;
    }

    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {
        StompHeaderAccessor accessor = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
        
        System.out.println("WebSocket interceptor called - Command: " + (accessor != null ? accessor.getCommand() : "null"));
        
        if (accessor != null) {
            if (StompCommand.CONNECT.equals(accessor.getCommand())) {
                System.out.println("Processing CONNECT command");
                authenticateWebSocketConnection(accessor);
            } else if (StompCommand.SEND.equals(accessor.getCommand())) {
                System.out.println("Processing SEND command - setting authentication context");
                // For SEND commands, get the user from the session and set authentication context
                if (accessor.getUser() instanceof UsernamePasswordAuthenticationToken) {
                    UsernamePasswordAuthenticationToken authToken = (UsernamePasswordAuthenticationToken) accessor.getUser();
                    SecurityContextHolder.getContext().setAuthentication(authToken);
                    System.out.println("Authentication context set for SEND command: " + authToken.getName());
                } else {
                    System.out.println("No authentication found in session for SEND command");
                }
            } else {
                System.out.println("Other STOMP command: " + accessor.getCommand());
            }
        }
        
        return message;
    }
    
    private void authenticateWebSocketConnection(StompHeaderAccessor accessor) {
                // First try Authorization header
                String authHeader = accessor.getFirstNativeHeader("Authorization");
                String jwt = null;
                
                // Extract JWT from Authorization header
                if (authHeader != null && authHeader.startsWith("Bearer ")) {
                    jwt = authHeader.substring(7);
                } else {
                    // Try to get JWT from session attributes (set during WebSocket handshake)
                    Object tokenObj = accessor.getSessionAttributes().get("jwt_token");
                    if (tokenObj instanceof String) {
                        jwt = (String) tokenObj;
                    } else {
                        System.out.println("No JWT token found in header or session");
                    }
                }
                
                if (jwt != null && !jwt.trim().isEmpty()) {
                    
                    try {
                        String username = jwtService.extractUsername(jwt);
                        
                        if (username != null) {
                            UserDetails userDetails = userDetailsService.loadUserByUsername(username);
                            boolean isTokenValid = tokenRepository.findByToken(jwt)
                                    .map(token -> !token.isExpired() && !token.isRevoked())
                                    .orElse(false);
                            
                            if (jwtService.isTokenValid(jwt, userDetails) && isTokenValid) {
                                UsernamePasswordAuthenticationToken authToken = 
                                    new UsernamePasswordAuthenticationToken(userDetails, null, userDetails.getAuthorities());
                                
                                // Set authentication in session attributes for later use
                                accessor.setUser(authToken);
                        accessor.getSessionAttributes().put("authenticated_user", userDetails);
                        accessor.getSessionAttributes().put("username", username);
                                SecurityContextHolder.getContext().setAuthentication(authToken);
                                
                                System.out.println("WebSocket authentication successful for user");
                            } else {
                                System.out.println("WebSocket authentication failed: Invalid token for user");
                            }
                        }
                    } catch (Exception e) {
                        System.out.println("WebSocket authentication error: " + e.getMessage());
                        e.printStackTrace();
                    }
                } else {
                    System.out.println("WebSocket connection without Authorization header");
                }
    }
}
