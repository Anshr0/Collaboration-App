package com.example.Collaboration.App.ratelimit;

import io.github.bucket4j.Bandwidth;
import io.github.bucket4j.Bucket;
import io.github.bucket4j.Refill;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.concurrent.ConcurrentHashMap;

@Component
@EnableConfigurationProperties(RateLimitProperties.class)
public class BucketRegistry {

    private final RateLimitProperties properties;
    private final ConcurrentHashMap<String, Bucket> buckets = new ConcurrentHashMap<>();

    public BucketRegistry(RateLimitProperties properties) {
        this.properties = properties;
    }

    public Bucket resolveBucket(RateLimitTier tier, String key) {
        return buckets.computeIfAbsent(tier.name() + ":" + key, k -> newBucket(tier));
    }

    private Bucket newBucket(RateLimitTier tier) {
        RateLimitProperties.Tier config = tier == RateLimitTier.AUTH ? properties.getAuth() : properties.getGeneral();
        Bandwidth limit = Bandwidth.classic(config.getCapacity(),
                Refill.greedy(config.getCapacity(), Duration.ofSeconds(config.getRefillPeriodSeconds())));
        return Bucket.builder().addLimit(limit).build();
    }

    public void reset() {
        buckets.clear();
    }
}
