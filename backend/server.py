import os
import uuid
import logging
from datetime import datetime, timezone
from typing import List, Optional
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from motor.motor_asyncio import AsyncIOMotorClient
from contextlib import asynccontextmanager

# Set up logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Database connection
MONGO_URL = os.environ.get('MONGO_URL', 'mongodb://localhost:27017')
DATABASE_NAME = "binance_rewards_db"

# Global variables
mongodb_client: Optional[AsyncIOMotorClient] = None
database = None

class RewardClaim(BaseModel):
    id: str
    crypto_type: str
    amount: float
    claimed_at: datetime
    livestream_host: str
    status: str = "claimed"

class BotConfig(BaseModel):
    is_active: bool
    detection_speed: int  # milliseconds
    auto_close_delay: int  # seconds
    enabled_cryptos: List[str]

class BotLog(BaseModel):
    id: str
    timestamp: datetime
    action: str
    crypto_type: Optional[str] = None
    amount: Optional[float] = None
    message: str

# Database connection lifecycle
@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    global mongodb_client, database
    try:
        mongodb_client = AsyncIOMotorClient(MONGO_URL)
        database = mongodb_client[DATABASE_NAME]
        # Test the connection
        await database.command('ping')
        logger.info("Successfully connected to MongoDB")
    except Exception as e:
        logger.error(f"Failed to connect to MongoDB: {e}")
        raise
    
    yield
    
    # Shutdown
    if mongodb_client:
        mongodb_client.close()
        logger.info("Disconnected from MongoDB")

# Create FastAPI app
app = FastAPI(
    title="Binance Rewards Auto Claimer",
    description="Automated reward claiming for Binance livestreams",
    version="1.0.0",
    lifespan=lifespan
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# API Routes

@app.get("/api/health")
async def health_check():
    """Health check endpoint"""
    return {"status": "healthy", "timestamp": datetime.now(timezone.utc)}

@app.post("/api/rewards/claim")
async def claim_reward(crypto_type: str, amount: float, host: str):
    """Simulate claiming a reward"""
    try:
        reward = {
            "id": str(uuid.uuid4()),
            "crypto_type": crypto_type,
            "amount": amount,
            "claimed_at": datetime.now(timezone.utc),
            "livestream_host": host,
            "status": "claimed"
        }
        
        # Save to database
        await database.rewards.insert_one(reward.copy())
        
        # Log the action
        log_entry = {
            "id": str(uuid.uuid4()),
            "timestamp": datetime.now(timezone.utc),
            "action": "reward_claimed",
            "crypto_type": crypto_type,
            "amount": amount,
            "message": f"Successfully claimed {amount} {crypto_type} from {host}'s livestream"
        }
        await database.logs.insert_one(log_entry.copy())
        
        return {"success": True, "reward": reward}
    except Exception as e:
        logger.error(f"Error claiming reward: {e}")
        raise HTTPException(status_code=500, detail="Failed to claim reward")

@app.get("/api/rewards")
async def get_rewards():
    """Get all claimed rewards"""
    try:
        rewards = []
        async for reward in database.rewards.find().sort("claimed_at", -1):
            # Convert ObjectId to string and remove it from the response
            reward_dict = dict(reward)
            reward_dict.pop("_id", None)  # Remove MongoDB _id field
            rewards.append(reward_dict)
        return {"rewards": rewards}
    except Exception as e:
        logger.error(f"Error fetching rewards: {e}")
        raise HTTPException(status_code=500, detail="Failed to fetch rewards")

@app.get("/api/rewards/stats")
async def get_rewards_stats():
    """Get reward statistics"""
    try:
        # Total rewards
        total_rewards = await database.rewards.count_documents({})
        
        # Rewards by crypto type
        pipeline = [
            {"$group": {
                "_id": "$crypto_type", 
                "count": {"$sum": 1}, 
                "total_amount": {"$sum": "$amount"}
            }}
        ]
        crypto_stats = []
        async for stat in database.rewards.aggregate(pipeline):
            crypto_stats.append({
                "crypto": stat["_id"],
                "count": stat["count"],
                "total_amount": stat["total_amount"]
            })
        
        # Recent activity (last 24 hours)
        from datetime import timedelta
        yesterday = datetime.now(timezone.utc) - timedelta(days=1)
        recent_count = await database.rewards.count_documents({
            "claimed_at": {"$gte": yesterday}
        })
        
        return {
            "total_rewards": total_rewards,
            "crypto_stats": crypto_stats,
            "recent_activity": recent_count
        }
    except Exception as e:
        logger.error(f"Error fetching stats: {e}")
        raise HTTPException(status_code=500, detail="Failed to fetch statistics")

@app.get("/api/bot/config")
async def get_bot_config():
    """Get bot configuration"""
    try:
        config = await database.config.find_one({"type": "bot_config"})
        if not config:
            # Default config
            default_config = {
                "type": "bot_config",
                "is_active": False,
                "detection_speed": 1000,
                "auto_close_delay": 3,
                "enabled_cryptos": ["BTC", "ETH", "BNB", "USDT", "SOL"]
            }
            await database.config.insert_one(default_config)
            # Remove MongoDB _id from response
            default_config.pop("_id", None)
            return default_config
        # Remove MongoDB _id from response
        config_dict = dict(config)
        config_dict.pop("_id", None)
        return config_dict
    except Exception as e:
        logger.error(f"Error fetching bot config: {e}")
        raise HTTPException(status_code=500, detail="Failed to fetch bot configuration")

@app.post("/api/bot/config")
async def update_bot_config(config: dict):
    """Update bot configuration"""
    try:
        config["type"] = "bot_config"
        await database.config.replace_one(
            {"type": "bot_config"},
            config,
            upsert=True
        )
        
        # Log configuration change
        log_entry = {
            "id": str(uuid.uuid4()),
            "timestamp": datetime.now(timezone.utc),
            "action": "config_updated",
            "message": f"Bot configuration updated. Active: {config.get('is_active', False)}"
        }
        await database.logs.insert_one(log_entry)
        
        return {"success": True, "config": config}
    except Exception as e:
        logger.error(f"Error updating bot config: {e}")
        raise HTTPException(status_code=500, detail="Failed to update bot configuration")

@app.get("/api/logs")
async def get_logs(limit: int = 50):
    """Get bot activity logs"""
    try:
        logs = []
        async for log in database.logs.find().sort("timestamp", -1).limit(limit):
            # Convert to dict and remove MongoDB _id
            log_dict = dict(log)
            log_dict.pop("_id", None)
            logs.append(log_dict)
        return {"logs": logs}
    except Exception as e:
        logger.error(f"Error fetching logs: {e}")
        raise HTTPException(status_code=500, detail="Failed to fetch logs")

@app.post("/api/logs")
async def add_log(action: str, message: str, crypto_type: str = None, amount: float = None):
    """Add a log entry"""
    try:
        log_entry = {
            "id": str(uuid.uuid4()),
            "timestamp": datetime.now(timezone.utc),
            "action": action,
            "crypto_type": crypto_type,
            "amount": amount,
            "message": message
        }
        await database.logs.insert_one(log_entry.copy())
        return {"success": True, "log": log_entry}
    except Exception as e:
        logger.error(f"Error adding log: {e}")
        raise HTTPException(status_code=500, detail="Failed to add log entry")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8001)