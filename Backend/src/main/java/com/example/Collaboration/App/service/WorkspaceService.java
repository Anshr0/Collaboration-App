package com.example.Collaboration.App.service;

import com.example.Collaboration.App.entity.*;
import com.example.Collaboration.App.repository.InvitationRepository;
import com.example.Collaboration.App.repository.UserRepository;
import com.example.Collaboration.App.repository.WorkspaceMemberRepository;
import com.example.Collaboration.App.repository.WorkspaceRepository;
import com.example.Collaboration.App.repository.DocumentRepository;
import com.example.Collaboration.App.repository.ChatMessageRepository;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.transaction.Transactional;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;
import java.util.stream.Collectors;

@Service
public class WorkspaceService {

    private final WorkspaceRepository workspaceRepository;
    private final WorkspaceMemberRepository workspaceMemberRepository;
    private final UserRepository userRepository;
    private final InvitationRepository invitationRepository;
    private final DocumentRepository documentRepository;
    private final ChatMessageRepository chatMessageRepository;
    
    @PersistenceContext
    private EntityManager entityManager;

    public WorkspaceService(WorkspaceRepository workspaceRepository, WorkspaceMemberRepository workspaceMemberRepository, UserRepository userRepository, InvitationRepository invitationRepository, DocumentRepository documentRepository, ChatMessageRepository chatMessageRepository) {
        this.workspaceRepository = workspaceRepository;
        this.workspaceMemberRepository = workspaceMemberRepository;
        this.userRepository = userRepository;
        this.invitationRepository = invitationRepository;
        this.documentRepository = documentRepository;
        this.chatMessageRepository = chatMessageRepository;
    }

    public List<Workspace> getAllWorkspaces() {
        return workspaceRepository.findAll();
    }

    public List<Workspace> getAllWorkspacesForUser(Long userId) {
        List<WorkspaceMember> userWorkspaces = workspaceMemberRepository.findByUserId(userId);
        return userWorkspaces.stream()
                .map(WorkspaceMember::getWorkspace)
                .collect(Collectors.toList());
    }

    public List<Workspace> getWorkspacesByNameForUser(String name, Long userId) {
        List<WorkspaceMember> userMemberships = workspaceMemberRepository.findByUserId(userId);
        return userMemberships.stream()
                .map(WorkspaceMember::getWorkspace)
                .filter(workspace -> workspace.getName().toLowerCase().contains(name.toLowerCase()))
                .collect(Collectors.toList());
    }

    public List<Workspace> getRecentWorkspacesThatUserOwns(Long ownerId) {
        return workspaceRepository.findByOwnerIdOrderByUpdatedAtDesc(ownerId);
    }

    public Optional<Workspace> getWorkspaceById(Long workspaceId) {
        return workspaceRepository.findById(workspaceId);
    }
    
    public Workspace getWorkspaceByIdRequired(Long workspaceId) {
        return workspaceRepository.findById(workspaceId)
                .orElseThrow(() -> new RuntimeException("Workspace not found"));
    }

    public Workspace createWorkspace(Workspace workspace) {
        Workspace savedWorkspace = workspaceRepository.save(workspace);

        if (savedWorkspace.getOwner() != null) {
            WorkspaceMember owner = new WorkspaceMember(savedWorkspace, savedWorkspace.getOwner(), Role.OWNER);
            workspaceMemberRepository.save(owner);
        } else {
            throw new RuntimeException("Workspace owner cannot be null");
        }
        
        return savedWorkspace;
    }

    public Workspace updateWorkspace(Long workspaceId, Workspace updatedWorkspace) {
        Optional<Workspace> foundWorkspace = workspaceRepository.findById(workspaceId);
        if (foundWorkspace.isPresent()) {
            Workspace workspaceToUpdate = foundWorkspace.get();
            workspaceToUpdate.setName(updatedWorkspace.getName());
            return workspaceRepository.save(workspaceToUpdate);
        }
        return null;
    }

    @Transactional
    public boolean deleteWorkspace(Long workspaceId) {
        Optional<Workspace> foundWorkspace = workspaceRepository.findById(workspaceId);
        if (foundWorkspace.isPresent()) {
            // Delete all related entities first to avoid foreign key constraint violations
            
            // Delete all workspace members
            List<WorkspaceMember> members = workspaceMemberRepository.findWorkspaceMembersByWorkspaceId(workspaceId);
            workspaceMemberRepository.deleteAll(members);
            
            // Delete all pending invitations for this workspace
            List<Invitation> invitations = invitationRepository.findByWorkspaceId(workspaceId);
            invitationRepository.deleteAll(invitations);
            
            // Delete all documents and their related entities (snapshots, updates, etc.)
            List<Document> documents = documentRepository.findByWorkspaceId(workspaceId);
            documentRepository.deleteAll(documents);
            
            // Delete all chat messages for this workspace
            List<ChatMessage> chatMessages = chatMessageRepository.findByWorkspaceId(workspaceId);
            chatMessageRepository.deleteAll(chatMessages);
            
            // Finally delete the workspace itself
            workspaceRepository.deleteById(workspaceId);
            return true;
        }
        return false;
    }

    public List<WorkspaceMember> getAllWorkspaceMembers(Long workspaceId) {
        return workspaceMemberRepository.findWorkspaceMembersByWorkspaceId(workspaceId);
    }

    public List<WorkspaceMember> getWorkspaceMembersByName(Long workspaceId, String name) {
        return workspaceMemberRepository.findWorkspaceMembersByWorkspaceId(workspaceId).stream().filter(workspaceMember -> workspaceMember.getUser().getFullName().toLowerCase().contains(name.toLowerCase())).collect(Collectors.toList());
    }

    public Optional<WorkspaceMember> getWorkspaceMember(Long workspaceId, Long memberId) {
        return workspaceMemberRepository.findWorkspaceMemberByWorkspaceIdAndUserId(workspaceId, memberId);
    }

    public WorkspaceMember updateWorkspaceMemberRole(Long workspaceId, Long userId, Role newRole) {
        Optional<WorkspaceMember> foundWorkspaceMember = workspaceMemberRepository.findWorkspaceMemberByWorkspaceIdAndUserId(workspaceId, userId);
        if (foundWorkspaceMember.isPresent()) {
            WorkspaceMember workspaceMemberToUpdate = foundWorkspaceMember.get();
            workspaceMemberToUpdate.setRole(newRole);
            return workspaceMemberRepository.save(workspaceMemberToUpdate);
        }
        return null;
    }

    @Transactional
    public boolean removeWorkspaceMember(Long workspaceId, Long memberId) {
        Optional<WorkspaceMember> foundWorkspaceMember = workspaceMemberRepository.findWorkspaceMemberByWorkspaceIdAndUserId(workspaceId, memberId);
        if (foundWorkspaceMember.isPresent()) {
            workspaceMemberRepository.deleteWorkspaceMemberByWorkspaceIdAndUserId(workspaceId, memberId);
            return true;
        }
        return false;
    }

    @Transactional
    public Invitation inviteUserByUsername(Long workspaceId, String usernameOrEmail, User inviter) {
        Workspace workspace = workspaceRepository.findById(workspaceId)
                .orElseThrow(() -> new RuntimeException("Workspace not found"));
        
        // Force entity manager flush to ensure all pending transactions are committed
        entityManager.flush();
        
        User invitedUser = null;

        Optional<User> userByUsername = userRepository.findByUsername(usernameOrEmail);
        if (userByUsername.isPresent()) {
            invitedUser = userByUsername.get();
        } else {
            Optional<User> userByEmail = userRepository.findByEmail(usernameOrEmail);
            if (userByEmail.isPresent()) {
                invitedUser = userByEmail.get();
            }
        }

        if (invitedUser == null) {
            throw new RuntimeException("User not found");
        }
        
        // Force loading of all user fields to prevent lazy loading issues
        invitedUser.getEmail();
        invitedUser.getFirstName();

        if (workspaceMemberRepository.findWorkspaceMemberByWorkspaceIdAndUserId(workspaceId, invitedUser.getId()).isPresent()) {
            throw new RuntimeException("User is already a member of this workspace");
        }

        List<Invitation> existingInvitations = invitationRepository.findInvitationsByInvitedUser(invitedUser)
                .stream()
                .filter(inv -> inv.getWorkspace().getId().equals(workspaceId) && !inv.isAccepted())
                .collect(Collectors.toList());
        
        if (!existingInvitations.isEmpty()) {
            throw new RuntimeException("User already has a pending invitation to this workspace");
        }

        Invitation invitation = new Invitation(workspace, inviter, invitedUser);
        return invitationRepository.save(invitation);
    }

    public List<Invitation> getPendingInvitations(Long userId) {
        Optional<User> foundUser = userRepository.findById(userId);
        return foundUser.map(user -> invitationRepository.findInvitationsByInvitedUser(user).stream().filter(invitation -> !invitation.isAccepted()).collect(Collectors.toList())).orElseThrow(() -> new RuntimeException("User not found"));
    }

    @Transactional
    public WorkspaceMember acceptInvitation(Long invitationId, User acceptingUser) {
        Invitation invitation = invitationRepository.findById(invitationId)
                .orElseThrow(() -> new RuntimeException("Invitation not found"));
        
        // Verify the invitation is for the accepting user
        if (!invitation.getInvitedUser().getId().equals(acceptingUser.getId())) {
            throw new RuntimeException("You can only accept invitations sent to you");
        }

        if (invitation.isAccepted()) {
            throw new RuntimeException("Invitation has already been accepted");
        }

        if (!workspaceRepository.existsById(invitation.getWorkspace().getId())) {
            throw new RuntimeException("Workspace no longer exists");
        }

        if (workspaceMemberRepository.findWorkspaceMemberByWorkspaceIdAndUserId(
                invitation.getWorkspace().getId(), acceptingUser.getId()).isPresent()) {
            throw new RuntimeException("You are already a member of this workspace");
        }

        invitation.setAccepted(true);
        invitation.setAcceptedAt(java.time.LocalDateTime.now());
        invitationRepository.save(invitation);

        WorkspaceMember newMember = new WorkspaceMember(
                invitation.getWorkspace(), 
                acceptingUser, 
                Role.VIEWER
        );
        
        return workspaceMemberRepository.save(newMember);
    }
    
    @Transactional
    public boolean declineInvitation(Long invitationId, User decliningUser) {
        Invitation invitation = invitationRepository.findById(invitationId)
                .orElseThrow(() -> new RuntimeException("Invitation not found"));
        
        // Verify the invitation is for the declining user
        if (!invitation.getInvitedUser().getId().equals(decliningUser.getId())) {
            throw new RuntimeException("You can only decline invitations sent to you");
        }

        if (invitation.isAccepted()) {
            throw new RuntimeException("Cannot decline an already accepted invitation");
        }

        invitationRepository.delete(invitation);
        return true;
    }
    
    public boolean isWorkspaceOwner(Long workspaceId, Long userId) {
        Optional<Workspace> workspace = workspaceRepository.findById(workspaceId);
        return workspace.isPresent() && workspace.get().getOwner().getId().equals(userId);
    }
    
    public Role getUserRoleInWorkspace(Long workspaceId, Long userId) {
        Optional<WorkspaceMember> member = workspaceMemberRepository.findWorkspaceMemberByWorkspaceIdAndUserId(workspaceId, userId);
        return member.map(WorkspaceMember::getRole).orElse(null);
    }
    
    public WorkspaceMember getWorkspaceMemberOrNull(Long workspaceId, Long userId) {
        return workspaceMemberRepository.findWorkspaceMemberByWorkspaceIdAndUserId(workspaceId, userId)
                .orElse(null);
    }
    
    public WorkspaceMember updateWorkspaceMember(WorkspaceMember member) {
        return workspaceMemberRepository.save(member);
    }
}
