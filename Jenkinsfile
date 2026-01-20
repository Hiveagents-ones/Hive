pipeline {
    agent any

    stages {
        stage('Checkout') {
            steps {
                checkout scm  // 自动检出当前分支代码
            }
        }

        stage('Build') {
            steps {
                sh 'echo "正在编译..."'
                sh 'npm install && npm run build' 
            }
        }
    }

    post {
        success {
            script {
                githubNotify status: 'SUCCESS', description: '✅ 编译成功！'
            }
        }
        failure {
            script {
                githubNotify status: 'FAILURE', description: '❌ 编译失败，请检查日志'
            }
        }
    }
}

