package com.example.Collaboration.App.config;

import org.springframework.http.server.ServerHttpRequest;
import org.springframework.http.server.ServerHttpResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.WebSocketHandler;
import org.springframework.web.socket.server.HandshakeInterceptor;

import java.net.URI;
import java.util.Map;

@Component
public class WebSocketHandshakeInterceptor implements HandshakeInterceptor {

    @Override
    public boolean beforeHandshake(ServerHttpRequest request, ServerHttpResponse response,
                                   WebSocketHandler wsHandler, Map<String, Object> attributes) throws Exception {
        
        // Extract JWT token from query parameter
        URI uri = request.getURI();
        String query = uri.getQuery();
        
        if (query != null) {
            String[] params = query.split("&");
            for (String param : params) {
                if (param.startsWith("token=")) {
                    String token = param.substring(6); // Remove "token="
                    if (!token.isEmpty()) {
                        // URL decode the token
                        token = java.net.URLDecoder.decode(token, "UTF-8");
                        
                        // Store token in session attributes for later use
                        attributes.put("jwt_token", token);
                        return true;
                    }
                }
            }
        }
        
        System.out.println("No JWT token found in WebSocket handshake URL");
        return false;
    }

    @Override
    public void afterHandshake(ServerHttpRequest request, ServerHttpResponse response,
                               WebSocketHandler wsHandler, Exception exception) {
        if (exception != null) {
            System.out.println("WebSocket handshake failed: " + exception.getMessage());
        } else {
            System.out.println("WebSocket handshake completed successfully");
        }
    }
}
