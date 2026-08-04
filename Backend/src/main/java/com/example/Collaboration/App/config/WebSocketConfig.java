package com.example.Collaboration.App.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.messaging.simp.config.ChannelRegistration;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.web.socket.config.annotation.EnableWebSocketMessageBroker;
import org.springframework.web.socket.config.annotation.StompEndpointRegistry;
import org.springframework.web.socket.config.annotation.WebSocketMessageBrokerConfigurer;

@Configuration
@EnableWebSocketMessageBroker
public class WebSocketConfig implements WebSocketMessageBrokerConfigurer {

    private final WebSocketAuthInterceptor webSocketAuthInterceptor;
    private final WebSocketHandshakeInterceptor webSocketHandshakeInterceptor;

    @Value("${app.ws.allowed-origin-patterns}")
    private String allowedOriginPatterns;

    public WebSocketConfig(WebSocketAuthInterceptor webSocketAuthInterceptor,
                          WebSocketHandshakeInterceptor webSocketHandshakeInterceptor) {
        this.webSocketAuthInterceptor = webSocketAuthInterceptor;
        this.webSocketHandshakeInterceptor = webSocketHandshakeInterceptor;
    }

    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {
        String[] originPatterns = allowedOriginPatterns.split(",");

        registry.addEndpoint("/ws-chat")
                .setAllowedOriginPatterns(originPatterns)
                .addInterceptors(webSocketHandshakeInterceptor)
                .withSockJS();

        registry.addEndpoint("/ws-document")
                .setAllowedOriginPatterns(originPatterns)
                .addInterceptors(webSocketHandshakeInterceptor)
                .withSockJS();
    }

    @Override
    public void configureMessageBroker(MessageBrokerRegistry registry) {
        registry.setApplicationDestinationPrefixes("/app");
        registry.enableSimpleBroker("/topic");
    }

    @Override
    public void configureClientInboundChannel(ChannelRegistration registration) {
        registration.interceptors(webSocketAuthInterceptor);
    }
}
