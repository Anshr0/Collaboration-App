package com.example.Collaboration.App.service;

import com.example.Collaboration.App.entity.Token;
import com.example.Collaboration.App.repository.TokenRepository;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class TokenService {

    private final TokenRepository tokenRepository;

    public TokenService(TokenRepository tokenRepository) {
        this.tokenRepository = tokenRepository;
    }

    @Scheduled(cron = "0 0 0 ? * MON")
    public void cleanUpRevokedTokens() {
        List<Token> tokensToDelete = tokenRepository.findAllByRevokedIsTrueAndExpiredIsTrue();
        tokenRepository.deleteAll(tokensToDelete);
    }
}
