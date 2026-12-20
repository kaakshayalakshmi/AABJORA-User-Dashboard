package in.aabjora;

import static org.springframework.http.HttpStatus.*;

import java.util.Map;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.server.ResponseStatusException;

@RestControllerAdvice
class Errors {

    static ResponseStatusException missing() {
        return new ResponseStatusException(NOT_FOUND, "Record not found.");
    }

    static ResponseStatusException invalid(String reason) {
        return new ResponseStatusException(BAD_REQUEST, reason);
    }

    static ResponseStatusException conflict(String reason) {
        return new ResponseStatusException(CONFLICT, reason);
    }

    @ExceptionHandler(ResponseStatusException.class)
    ResponseEntity<?> status(ResponseStatusException e) {
        return ResponseEntity.status(e.getStatusCode()).body(Map.of("message", e.getReason()));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    ResponseEntity<?> validation(MethodArgumentNotValidException e) {
        var error = e.getBindingResult().getFieldErrors().getFirst();
        return ResponseEntity.badRequest().body(
            Map.of("message", error.getField() + " " + error.getDefaultMessage())
        );
    }

    @ExceptionHandler(DuplicateKeyException.class)
    ResponseEntity<?> duplicate() {
        return status(conflict("This item already exists."));
    }

    @ExceptionHandler(MaxUploadSizeExceededException.class)
    ResponseEntity<?> large() {
        return status(invalid("Choose a PDF up to 5 MB."));
    }
}
