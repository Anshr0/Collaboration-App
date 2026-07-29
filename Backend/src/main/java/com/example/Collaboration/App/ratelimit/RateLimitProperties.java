package com.example.Collaboration.App.ratelimit;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.beans.factory.annotation.Value;

import jakarta.annotation.PostConstruct;

@ConfigurationProperties(prefix = "app.rate-limit")
public class RateLimitProperties {

    @Value("${app.rate-limit.general.capacity}")
    private int generalCapacity;

    @Value("${app.rate-limit.auth.capacity}")
    private int authCapacity;

    @Value("${app.rate-limit.refill-period-seconds}")
    private int refillPeriodSeconds;

    private Tier general;
    private Tier auth;

    @PostConstruct
    private void init() {
        general = new Tier(generalCapacity, refillPeriodSeconds);
        auth = new Tier(authCapacity, refillPeriodSeconds);
    }

    public Tier getGeneral() {
        return general;
    }

    public void setGeneral(Tier general) {
        this.general = general;
    }

    public Tier getAuth() {
        return auth;
    }

    public void setAuth(Tier auth) {
        this.auth = auth;
    }

    public static class Tier {
        private int capacity;
        private int refillPeriodSeconds;

        public Tier() {
        }

        public Tier(int capacity, int refillPeriodSeconds) {
            this.capacity = capacity;
            this.refillPeriodSeconds = refillPeriodSeconds;
        }

        public int getCapacity() {
            return capacity;
        }

        public void setCapacity(int capacity) {
            this.capacity = capacity;
        }

        public int getRefillPeriodSeconds() {
            return refillPeriodSeconds;
        }

        public void setRefillPeriodSeconds(int refillPeriodSeconds) {
            this.refillPeriodSeconds = refillPeriodSeconds;
        }
    }
}
