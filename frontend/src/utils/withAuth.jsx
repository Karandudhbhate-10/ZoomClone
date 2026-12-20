import { useEffect } from "react";
import { useNavigate } from "react-router-dom";

/**
 * Higher-order component that protects routes requiring a logged-in user.
 * Redirects to /auth if no auth token is found in localStorage.
 */
const withAuth = (WrappedComponent) => {
  const AuthComponent = (props) => {
    const navigate = useNavigate();
    const isAuthenticated = Boolean(localStorage.getItem("token"));

    useEffect(() => {
      if (!isAuthenticated) {
        navigate("/auth");
      }
    }, [isAuthenticated, navigate]);

    if (!isAuthenticated) {
      return null;
    }

    return <WrappedComponent {...props} />;
  };

  return AuthComponent;
};

export default withAuth;
