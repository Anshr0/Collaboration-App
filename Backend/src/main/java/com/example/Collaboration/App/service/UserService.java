package com.example.Collaboration.App.service;

import com.example.Collaboration.App.entity.User;
import com.example.Collaboration.App.repository.UserRepository;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;
import java.util.stream.Collectors;

@Service
public class UserService {

    private final UserRepository userRepository;

    public UserService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    public List<User> getUsersByUsernameOrEmail(String usernameOrEmail) {
        return userRepository.findAll().stream().filter(user -> user.getUsername().toLowerCase().contains(usernameOrEmail.toLowerCase()) || user.getEmail().toLowerCase().contains(usernameOrEmail.toLowerCase())).collect(Collectors.toList());
    }

    public Optional<User> getUserById(Long id) {
        return userRepository.findById(id);
    }

    public User addUser(User user) {
        return userRepository.save(user);
    }

    public User updateUser(Long id, User updatedUser) {
        Optional<User> foundUser = userRepository.findById(id);
        if (foundUser.isPresent()) {
            User userToUpdate = foundUser.get();
            userToUpdate.setFirstName(updatedUser.getFirstName());
            userToUpdate.setLastName(updatedUser.getLastName());
            return userRepository.save(userToUpdate);
        }
        return null;
    }
}
