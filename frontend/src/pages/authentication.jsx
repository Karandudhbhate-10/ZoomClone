import * as React from "react";
import { Link, useNavigate } from "react-router-dom";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import VideocamRoundedIcon from "@mui/icons-material/VideocamRounded";
import { Alert, CircularProgress, Snackbar } from "@mui/material";
import Avatar from "@mui/material/Avatar";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CssBaseline from "@mui/material/CssBaseline";
import Grid from "@mui/material/Grid";
import Paper from "@mui/material/Paper";
import TextField from "@mui/material/TextField";
import { createTheme, ThemeProvider } from "@mui/material/styles";
import { AuthContext } from "../contexts/AuthContext";

const darkAuthTheme = createTheme({
  palette: {
    mode: "dark",
    primary: { main: "#ff9839" },
    background: { default: "#0b0f19", paper: "#111827" },
  },
  shape: { borderRadius: 12 },
});

export default function Authentication() {
  const [username, setUsername] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [name, setName] = React.useState("");
  const [error, setError] = React.useState("");
  const [message, setMessage] = React.useState("");
  const [loading, setLoading] = React.useState(false);

  // 0 = Sign In, 1 = Sign Up
  const [formState, setFormState] = React.useState(0);
  const [open, setOpen] = React.useState(false);

  const navigate = useNavigate();
  const { handleRegister, handleLogin } = React.useContext(AuthContext);

  React.useEffect(() => {
    if (localStorage.getItem("token")) {
      navigate("/home");
    }
  }, [navigate]);

  const handleAuth = async (e) => {
    e.preventDefault();
    setError("");

    if (
      !username.trim() ||
      !password.trim() ||
      (formState === 1 && !name.trim())
    ) {
      setError("Please fill in all required fields.");
      return;
    }

    if (formState === 1 && password.length < 4) {
      setError("Password must be at least 4 characters long.");
      return;
    }

    setLoading(true);
    try {
      if (formState === 0) {
        await handleLogin(username.trim(), password);
      } else {
        const result = await handleRegister(
          name.trim(),
          username.trim(),
          password
        );
        setMessage(result || "Account created!");
        setOpen(true);
      }
    } catch (err) {
      const errMessage =
        err?.response?.data?.message ||
        "Unable to reach the server. Please make sure the backend is running on port 8000.";
      setError(errMessage);
    } finally {
      setLoading(false);
    }
  };

  const switchMode = (nextState) => {
    setFormState(nextState);
    setError("");
  };

  return (
    <ThemeProvider theme={darkAuthTheme}>
      <Grid container component="main" sx={{ minHeight: "100vh" }}>
        <CssBaseline />
        <Grid
          item
          xs={false}
          sm={5}
          md={7}
          sx={{
            display: { xs: "none", sm: "flex" },
            flexDirection: "column",
            justifyContent: "space-between",
            p: 6,
            background:
              "radial-gradient(circle at 20% 20%, rgba(255, 152, 57, 0.2), transparent 45%), radial-gradient(circle at 80% 80%, rgba(99, 102, 241, 0.22), transparent 45%), #0b0f19",
            borderRight: "1px solid rgba(255,255,255,0.07)",
          }}
        >
          <Link
            to="/"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "10px",
              color: "#fff",
              textDecoration: "none",
              fontWeight: 700,
              fontSize: "1.25rem",
            }}
          >
            <span
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                background: "linear-gradient(135deg, #ff9839, #f97316)",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <VideocamRoundedIcon fontSize="small" />
            </span>
            Baat Cheet
          </Link>

          <Box sx={{ maxWidth: 480 }}>
            <h1 style={{ fontSize: "2.6rem", lineHeight: 1.15, marginBottom: 16 }}>
              Your meetings,{" "}
              <span style={{ color: "#ff9839" }}>simplified.</span>
            </h1>
            <p style={{ color: "#94a3b8", fontSize: "1.05rem", lineHeight: 1.6 }}>
              Sign in to create instant rooms, keep track of your meeting
              history, and jump back into conversations with one click.
            </p>
          </Box>

          <p style={{ color: "#64748b", fontSize: "0.85rem" }}>
            WebRTC peer-to-peer encryption &amp; live Socket.IO rooms
          </p>
        </Grid>

        <Grid
          item
          xs={12}
          sm={7}
          md={5}
          component={Paper}
          elevation={0}
          square
          sx={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            px: { xs: 3, sm: 6 },
            py: 5,
            backgroundColor: "#111827",
          }}
        >
          <Box sx={{ maxWidth: 420, width: "100%", mx: "auto" }}>
            <Link
              to="/"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                color: "#94a3b8",
                textDecoration: "none",
                fontSize: "0.9rem",
                marginBottom: "24px",
              }}
            >
              <ArrowBackRoundedIcon fontSize="small" />
              Back to home
            </Link>

            <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, mb: 3 }}>
              <Avatar sx={{ bgcolor: "rgba(255, 152, 57, 0.16)", color: "#ff9839" }}>
                <LockOutlinedIcon />
              </Avatar>
              <div>
                <h2 style={{ fontSize: "1.5rem", fontWeight: 700 }}>
                  {formState === 0 ? "Welcome back" : "Create an account"}
                </h2>
                <p style={{ color: "#94a3b8", fontSize: "0.9rem" }}>
                  {formState === 0
                    ? "Sign in to your Baat Cheet account"
                    : "Get started in seconds"}
                </p>
              </div>
            </Box>

            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 1,
                p: 0.5,
                mb: 2,
                borderRadius: "12px",
                backgroundColor: "rgba(255,255,255,0.04)",
                border: "1px solid rgba(255,255,255,0.08)",
              }}
            >
              <Button
                variant={formState === 0 ? "contained" : "text"}
                onClick={() => switchMode(0)}
                sx={{
                  borderRadius: "10px",
                  fontWeight: 600,
                  color: formState === 0 ? "#fff" : "#94a3b8",
                }}
              >
                Sign In
              </Button>
              <Button
                variant={formState === 1 ? "contained" : "text"}
                onClick={() => switchMode(1)}
                sx={{
                  borderRadius: "10px",
                  fontWeight: 600,
                  color: formState === 1 ? "#fff" : "#94a3b8",
                }}
              >
                Sign Up
              </Button>
            </Box>

            <Box component="form" noValidate onSubmit={handleAuth}>
              {formState === 1 && (
                <TextField
                  margin="normal"
                  required
                  fullWidth
                  id="name"
                  label="Full Name"
                  name="name"
                  value={name}
                  autoFocus
                  onChange={(e) => setName(e.target.value)}
                />
              )}

              <TextField
                margin="normal"
                required
                fullWidth
                id="username"
                label="Username"
                name="username"
                value={username}
                autoFocus={formState === 0}
                onChange={(e) => setUsername(e.target.value)}
              />
              <TextField
                margin="normal"
                required
                fullWidth
                name="password"
                label="Password"
                value={password}
                type="password"
                onChange={(e) => setPassword(e.target.value)}
                id="password"
              />

              {error && (
                <Alert severity="error" sx={{ mt: 2 }}>
                  {error}
                </Alert>
              )}

              <Button
                type="submit"
                fullWidth
                variant="contained"
                disabled={loading}
                sx={{
                  mt: 3,
                  py: 1.4,
                  fontWeight: 700,
                  fontSize: "0.95rem",
                  color: "#fff",
                }}
              >
                {loading ? (
                  <CircularProgress size={22} color="inherit" />
                ) : formState === 0 ? (
                  "Login"
                ) : (
                  "Create Account"
                )}
              </Button>
            </Box>
          </Box>
        </Grid>
      </Grid>

      <Snackbar
        open={open}
        autoHideDuration={4000}
        onClose={() => setOpen(false)}
        message={message}
      />
    </ThemeProvider>
  );
}
