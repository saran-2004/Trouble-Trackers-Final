import jwt from "jsonwebtoken";

const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET) {
  console.error("JWT_SECRET not set");
  process.exit(1);
}

const auth = (req, res, next) => {
  const token = req.header("Authorization")?.replace("Bearer ", "");

  if (!token) {
    return res.status(401).json({
      message: "No token, authorization denied.",
    });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);

    // Attach user profile information down to request stream
    req.user = decoded.user;
    req.userId = decoded.user._id;

    next();
  } catch (err) {
    // 401 = "not authenticated (any more)". The frontend's axios interceptor
    // listens for 401 to silently get a new access token with the refresh cookie.
    // (It used to be 403, so an expired 15-minute token left the dashboard empty.)
    return res.status(401).json({
      message: "Token is not valid.",
    });
  }
};

export default auth;