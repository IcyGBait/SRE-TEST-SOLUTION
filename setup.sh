#!/bin/bash

# SRE Assignment Setup Script
# This script prepares the environment and starts the application
# with Docker Compose, ensuring all dependencies are met

set -e

echo "🚀 SRE Assignment Setup Starting..."

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check if Docker is installed and running
check_docker() {
    print_status "Checking Docker installation..."
    
    if ! command -v docker &> /dev/null; then
        print_error "Docker is not installed. Please install Docker first."
        exit 1
    fi
    
    if ! docker info &> /dev/null; then
        print_error "Docker is not running. Please start Docker first."
        exit 1
    fi
    
    if ! command -v docker-compose &> /dev/null; then
        print_error "Docker Compose is not installed. Please install Docker Compose first."
        exit 1
    fi
    
    print_success "Docker and Docker Compose are available"
}

# Check system resources
check_resources() {
    print_status "Checking system resources..."
    
    # Check available memory (at least 4GB recommended)
    if [[ "$OSTYPE" == "linux-gnu"* ]]; then
        available_mem=$(free -g | awk 'NR==2{print $7}')
        if [ "$available_mem" -lt 3 ]; then
            print_warning "Less than 4GB RAM available. The application might run slowly."
        fi
    elif [[ "$OSTYPE" == "darwin"* ]]; then
        # macOS
        print_status "macOS detected. Ensure Docker Desktop has at least 4GB memory allocated."
    fi
    
    # Check available disk space (at least 2GB recommended)
    available_space=$(df -BG . | awk 'NR==2 {print $4}' | sed 's/G//')
    if [ "$available_space" -lt 2 ]; then
        print_warning "Less than 2GB disk space available."
    fi
}

# Check port availability
check_ports() {
    print_status "Checking port availability..."
    
    ports=(3000 3001 4000 9092 2181 2379)
    occupied_ports=()
    
    for port in "${ports[@]}"; do
        if lsof -Pi :$port -sTCP:LISTEN -t >/dev/null 2>&1; then
            occupied_ports+=($port)
        fi
    done
    
    if [ ${#occupied_ports[@]} -gt 0 ]; then
        print_warning "The following ports are already in use: ${occupied_ports[*]}"
        print_warning "Please stop the services using these ports or the application may fail to start."
        read -p "Continue anyway? (y/N): " -n 1 -r
        echo
        if [[ ! $REPLY =~ ^[Yy]$ ]]; then
            print_status "Setup cancelled."
            exit 1
        fi
    else
        print_success "All required ports are available"
    fi
}

# Make scripts executable
prepare_scripts() {
    print_status "Making scripts executable..."
    chmod +x scripts/*.sh
    print_success "Scripts prepared"
}

# Clean up previous runs
cleanup_previous() {
    print_status "Cleaning up previous runs..."
    
    if [ "$(docker ps -aq)" ]; then
        print_status "Stopping existing containers..."
        docker-compose down -v --remove-orphans 2>/dev/null || true
    fi
    
    # Remove unused images to free space
    docker image prune -f >/dev/null 2>&1 || true
    
    print_success "Cleanup completed"
}

# Build and start services
start_services() {
    print_status "Building and starting services..."
    print_status "This may take several minutes on the first run..."
    
    # Build images
    print_status "Building Docker images..."
    docker-compose build --no-cache
    
    # Start services
    print_status "Starting services..."
    docker-compose up -d
    
    print_success "Services started in background"
}

# Wait for services to be ready
wait_for_services() {
    print_status "Waiting for services to be ready..."
    
    # Wait for TiDB
    print_status "Waiting for TiDB database..."
    timeout=60
    while ! docker exec tidb curl -f -s http://localhost:10080/status >/dev/null 2>&1; do
        sleep 2
        timeout=$((timeout - 2))
        if [ $timeout -le 0 ]; then
            print_error "TiDB failed to start within 60 seconds"
            exit 1
        fi
    done
    print_success "TiDB is ready"
    
    # Wait for backend
    print_status "Waiting for backend API..."
    timeout=30
    while ! curl -f http://localhost:3001/api/health >/dev/null 2>&1; do
        sleep 2
        timeout=$((timeout - 2))
        if [ $timeout -le 0 ]; then
            print_error "Backend API failed to start within 30 seconds"
            exit 1
        fi
    done
    print_success "Backend API is ready"
    
    # Wait for frontend
    print_status "Waiting for frontend..."
    timeout=30
    while ! curl -f http://localhost:3000 >/dev/null 2>&1; do
        sleep 2
        timeout=$((timeout - 2))
        if [ $timeout -le 0 ]; then
            print_error "Frontend failed to start within 30 seconds"
            exit 1
        fi
    done
    print_success "Frontend is ready"
    
    # Give CDC and consumer more time to initialize
    print_status "Waiting for CDC and consumer to initialize..."
    sleep 15
}

# Display service status
show_status() {
    print_status "Service Status:"
    echo
    docker-compose ps
    echo
}

# Display access information
show_access_info() {
    echo
    print_success "🎉 SRE Assignment is now running!"
    echo
    echo "Access Points:"
    echo "  Frontend:  http://localhost:3000"
    echo "  Backend:   http://localhost:3001/api/health"
    echo "  Database:  localhost:4000 (MySQL protocol)"
    echo
    echo "Default Login Credentials:"
    echo "  Username: admin     Password: admin123"
    echo "  Username: testuser  Password: test123"
    echo
    echo "Database Login Credentials:"
    echo "  Username: root      Password: "
    echo 
    echo "Monitoring Commands:"
    echo "  View all logs:       docker-compose logs -f"
    echo "  View backend logs:   docker-compose logs -f backend"
    echo "  View consumer logs:  docker-compose logs -f consumer"
    echo "  View CDC logs:       docker-compose logs -f ticdc"
    echo "  Stop application:    docker-compose down"
    echo
    print_status "Check the README.md for detailed usage instructions."
}

# Handle errors
handle_error() {
    print_error "Setup failed!"
    print_status "Showing service logs for troubleshooting:"
    docker-compose logs --tail=50
    print_status "Run 'docker-compose down -v' to clean up and try again."
    exit 1
}

# Main execution
main() {
    echo "========================================="
    echo "  SRE Assignment - Automated Setup"
    echo "========================================="
    echo
    
    # Set error handler
    trap 'handle_error' ERR
    
    # Pre-flight checks
    check_docker
    check_resources
    check_ports
    
    # Setup
    prepare_scripts
    cleanup_previous
    
    # Start application
    start_services
    wait_for_services
    
    # Show results
    show_status
    show_access_info
}

# Run main function
main "$@"