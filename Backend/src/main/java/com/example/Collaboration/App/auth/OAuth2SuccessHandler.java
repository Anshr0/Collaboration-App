package com.example.Collaboration.App.auth;

import com.example.Collaboration.App.entity.Token;
import com.example.Collaboration.App.entity.TokenType;
import com.example.Collaboration.App.entity.User;
import com.example.Collaboration.App.repository.TokenRepository;
import com.example.Collaboration.App.repository.UserRepository;
import com.example.Collaboration.App.service.JwtService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.Authentication;
import java.io.IOException;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.security.web.authentication.AuthenticationSuccessHandler;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
public class OAuth2SuccessHandler implements AuthenticationSuccessHandler {

    private final JwtService jwtService;
    private final UserRepository userRepository;
    private final TokenRepository tokenRepository;

    @Value("${app.frontend-url}")
    private String frontendUrl;

    public OAuth2SuccessHandler(JwtService jwtService, UserRepository userRepository, TokenRepository tokenRepository) {
        this.jwtService = jwtService;
        this.userRepository = userRepository;
        this.tokenRepository = tokenRepository;
    }

    @Override
    public void onAuthenticationSuccess(HttpServletRequest request,
                                        HttpServletResponse response,
                                        Authentication authentication) throws IOException {

        OAuth2User oAuth2User = (OAuth2User) authentication.getPrincipal();
        String email = oAuth2User.getAttribute("email");
        User user = userRepository.findByEmail(email).orElseThrow(() -> new RuntimeException("User not found"));
        String jwtToken = jwtService.generateToken(user);
        String refreshToken = jwtService.generateRefreshToken(user);
        revokeAllUserTokens(user);

        Token acessToken = new Token(jwtToken, TokenType.BEARER, false, false, user);
        Token refreshTokenEntity = new Token(refreshToken, TokenType.BEARER, false, false, user);
        tokenRepository.save(acessToken);
        tokenRepository.save(refreshTokenEntity);

        // Redirect to frontend with tokens
        String redirectUrl = String.format("%s/oauth2/callback?access_token=%s&refresh_token=%s",
                                          frontendUrl, jwtToken, refreshToken);
        response.sendRedirect(redirectUrl);
    }

    private void revokeAllUserTokens(User user) {
        List<Token> validTokens = tokenRepository.findAllValidTokensByUserId(user.getId());
        if (validTokens.isEmpty()) {
            return;
        }
        validTokens.forEach(token -> {
            token.setExpired(true);
            token.setRevoked(true);
        });
        tokenRepository.saveAll(validTokens);
    }
}