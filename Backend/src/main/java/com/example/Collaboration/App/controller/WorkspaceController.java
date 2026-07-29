package com.example.Collaboration.App.controller;

import com.example.Collaboration.App.dto.InviteUserRequest;
import com.example.Collaboration.App.dto.RoleUpdateRequest;
import com.example.Collaboration.App.entity.Invitation;
import com.example.Collaboration.App.entity.Workspace;
import com.example.Collaboration.App.entity.WorkspaceMember;
import com.example.Collaboration.App.entity.User;
import com.example.Collaboration.App.service.WorkspaceService;
import com.example.Collaboration.App.service.AuthenticationService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Optional;

@RestController
@RequestMapping("/api/v1/workspaces")
public class WorkspaceController {

    private final WorkspaceService workspaceService;
    private final AuthenticationService authenticationService;

    public WorkspaceController(WorkspaceService workspaceService, AuthenticationService authenticationService) {
        this.workspaceService = workspaceService;
        this.authenticationService = authenticationService;
    }

    private User getCurrentUser() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        UserDetails userDetails = (UserDetails) authentication.getPrincipal();
        String username = userDetails.getUsername();
        return authenticationService.getCurrentUserByUsername(username);
    }

    @GetMapping
    public List<Workspace> getWorkspaces(@RequestParam(required = false) String name) {
        User currentUser = getCurrentUser();
        if (name != null) {
            return workspaceService.getWorkspacesByNameForUser(name, currentUser.getId());
        }
        return workspaceService.getAllWorkspacesForUser(currentUser.getId());
    }

    @GetMapping("/owner/{ownerId}")
    public List<Workspace> getRecentWorkspacesThatUserOwns(@PathVariable Long ownerId) {
        return workspaceService.getRecentWorkspacesThatUserOwns(ownerId);
    }

    @GetMapping("/{workspaceId}")
    public ResponseEntity<Workspace> getWorkspace(@PathVariable Long workspaceId) {
        Optional<Workspace> foundWorkspace = workspaceService.getWorkspaceById(workspaceId);
        return foundWorkspace.map(ResponseEntity::ok).orElse(new ResponseEntity<>(HttpStatus.NOT_FOUND));
    }

    @PostMapping
    public ResponseEntity<Workspace> createWorkspace(@RequestBody Workspace workspace) {
        User currentUser = getCurrentUser();
        workspace.setOwner(currentUser);
        return new ResponseEntity<>(workspaceService.createWorkspace(workspace), HttpStatus.CREATED);
    }

    @PutMapping("/{workspaceId}")
    public ResponseEntity<?> updateWorkspace(@PathVariable Long workspaceId, @RequestBody Workspace workspace) {
        try {
            User currentUser = getCurrentUser();

            if (!workspaceService.isWorkspaceOwner(workspaceId, currentUser.getId())) {
                return new ResponseEntity<>("Only workspace owners can update workspace", HttpStatus.FORBIDDEN);
            }
            
            Workspace updatedWorkspace = workspaceService.updateWorkspace(workspaceId, workspace);
            if (updatedWorkspace != null) {
                return ResponseEntity.ok(updatedWorkspace);
            }
            return new ResponseEntity<>("Workspace not found", HttpStatus.NOT_FOUND);
        } catch (Exception e) {
            return new ResponseEntity<>(e.getMessage(), HttpStatus.BAD_REQUEST);
        }
    }

    @DeleteMapping("/{workspaceId}")
    public ResponseEntity<?> deleteWorkspace(@PathVariable Long workspaceId) {
        try {
            User currentUser = getCurrentUser();

            if (!workspaceService.isWorkspaceOwner(workspaceId, currentUser.getId())) {
                return new ResponseEntity<>("Only workspace owners can delete workspace", HttpStatus.FORBIDDEN);
            }
            
            if (workspaceService.deleteWorkspace(workspaceId)) {
                return new ResponseEntity<>(HttpStatus.NO_CONTENT);
            }
            return new ResponseEntity<>("Workspace not found", HttpStatus.NOT_FOUND);
        } catch (Exception e) {
            return new ResponseEntity<>(e.getMessage(), HttpStatus.BAD_REQUEST);
        }
    }

    @GetMapping("/{workspaceId}/members")
    public List<WorkspaceMember> getWorkspaceMembers(@PathVariable Long workspaceId, @RequestParam(required = false) String name) {
        if (name != null) {
            return workspaceService.getWorkspaceMembersByName(workspaceId, name);
        }
        return workspaceService.getAllWorkspaceMembers(workspaceId);
    }

    @GetMapping("/{workspaceId}/members/{userId}")
    public ResponseEntity<WorkspaceMember> getWorkspaceMember(@PathVariable Long workspaceId, @PathVariable Long userId) {
        Optional<WorkspaceMember> foundMember = workspaceService.getWorkspaceMember(workspaceId, userId);
        return foundMember.map(ResponseEntity::ok).orElse(new ResponseEntity<>(HttpStatus.NOT_FOUND));
    }

    @PutMapping("/{workspaceId}/members/{userId}/role")
    public ResponseEntity<?> updateWorkspaceMemberRole(@PathVariable Long workspaceId, @PathVariable Long userId, @RequestBody RoleUpdateRequest request) {
        try {
            User currentUser = getCurrentUser();

            if (!workspaceService.isWorkspaceOwner(workspaceId, currentUser.getId())) {
                return new ResponseEntity<>("Only workspace owners can update member roles", HttpStatus.FORBIDDEN);
            }
            
            WorkspaceMember updatedWorkspaceMember = workspaceService.updateWorkspaceMemberRole(workspaceId, userId, request.getRole());
            if (updatedWorkspaceMember != null) {
                return ResponseEntity.ok(updatedWorkspaceMember);
            }
            return new ResponseEntity<>("Member not found", HttpStatus.NOT_FOUND);
        } catch (Exception e) {
            return new ResponseEntity<>(e.getMessage(), HttpStatus.BAD_REQUEST);
        }
    }

    @DeleteMapping("/{workspaceId}/members/{userId}")
    public ResponseEntity<?> removeWorkspaceMember(@PathVariable Long workspaceId, @PathVariable Long userId) {
        try {
            User currentUser = getCurrentUser();

            if (!workspaceService.isWorkspaceOwner(workspaceId, currentUser.getId())) {
                return new ResponseEntity<>("Only workspace owners can remove members", HttpStatus.FORBIDDEN);
            }
            
            if (workspaceService.removeWorkspaceMember(workspaceId, userId)) {
                return new ResponseEntity<>(HttpStatus.NO_CONTENT);
            }
            return new ResponseEntity<>("Member not found", HttpStatus.NOT_FOUND);
        } catch (Exception e) {
            return new ResponseEntity<>(e.getMessage(), HttpStatus.BAD_REQUEST);
        }
    }

    @PostMapping("/{workspaceId}/invite")
    public ResponseEntity<?> inviteUser(@PathVariable Long workspaceId, @RequestBody InviteUserRequest request) {
        try {
            User currentUser = getCurrentUser();

            if (!workspaceService.isWorkspaceOwner(workspaceId, currentUser.getId())) {
                return new ResponseEntity<>("Only workspace owners can invite users", HttpStatus.FORBIDDEN);
            }
            
            Invitation invitation = workspaceService.inviteUserByUsername(workspaceId, request.getUsernameOrEmail(), currentUser);
            return new ResponseEntity<>(invitation, HttpStatus.CREATED);
        } catch (RuntimeException e) {
            return new ResponseEntity<>(e.getMessage(), HttpStatus.BAD_REQUEST);
        }
    }

    @GetMapping("/invitations/{userId}")
    public List<Invitation> getPendingInvitations(@PathVariable Long userId) {
        return workspaceService.getPendingInvitations(userId);
    }

    @PostMapping("/invitations/{invitationId}/accept")
    public ResponseEntity<WorkspaceMember> acceptInvitation(@PathVariable Long invitationId) {
        try {
            User currentUser = getCurrentUser();
            WorkspaceMember member = workspaceService.acceptInvitation(invitationId, currentUser);
            return new ResponseEntity<>(member, HttpStatus.CREATED);
        } catch (RuntimeException e) {
            return new ResponseEntity<>(null, HttpStatus.BAD_REQUEST);
        }
    }
    
    @PostMapping("/invitations/{invitationId}/decline")
    public ResponseEntity<Void> declineInvitation(@PathVariable Long invitationId) {
        try {
            User currentUser = getCurrentUser();
            workspaceService.declineInvitation(invitationId, currentUser);
            return new ResponseEntity<>(HttpStatus.NO_CONTENT);
        } catch (RuntimeException e) {
            return new ResponseEntity<>(HttpStatus.BAD_REQUEST);
        }
    }
}
