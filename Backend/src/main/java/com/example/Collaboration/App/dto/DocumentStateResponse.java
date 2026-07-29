package com.example.Collaboration.App.dto;

import java.util.List;

public class DocumentStateResponse {
    private String snapshot;
    private List<String> updates;

    public DocumentStateResponse() {
    }

    public DocumentStateResponse(String snapshot, List<String> updates) {
        this.snapshot = snapshot;
        this.updates = updates;
    }

    public String getSnapshot() {
        return snapshot;
    }

    public List<String> getUpdates() {
        return updates;
    }
}
